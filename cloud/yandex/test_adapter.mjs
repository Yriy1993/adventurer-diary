import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {YandexProvider} from './adapter.mjs';
import {connectionConfig,makeOperation,assertProvider} from '../contract.mjs';
import {CloudSession} from '../session.mjs';
import {DurableOutbox} from '../outbox.mjs';
const origin='https://cloud02.invalid';
const account='synthetic-account';
const config=connectionConfig({providerId:'yandex',accountRef:account,endpoint:origin});
const code=c=>e=>e.code===c;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,timeout=5000){const t=Date.now();while(!fn()){if(Date.now()-t>timeout)throw Error('timeout');await sleep(25);}}
async function bridge(dir){
  const child=spawn('python',[fileURLToPath(new URL('./local_bridge.py',import.meta.url)),dir],{stdio:['ignore','pipe','pipe']});
  let error='';child.stderr.on('data',x=>error+=x);
  const port=await new Promise((resolve,reject)=>{
    child.once('error',reject);child.once('exit',()=>reject(Error('bridge '+error)));
    child.stdout.once('data',x=>resolve(Number(String(x).trim())));
  });
  assert(port>0);
  const send=event=>fetch('http://127.0.0.1:'+port+'/gateway-event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event)});
  const stop=async()=>{if(child.exitCode!==null)return;child.kill();await once(child,'exit');};
  return {send,stop};
}
const mem=()=>{const state=new Map();return {getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v)}};
function rpcFetch(send,lose=()=>false){
  return async(url,opt)=>{
    assert.equal(url,origin+'/v1/rpc');assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'omit');
    const r=await send({path:'/v1/rpc',httpMethod:'POST',headers:opt.headers,body:opt.body});
    if(lose(JSON.parse(opt.body)))throw Error('simulated dropped reply after response');
    return r;
  };
}
function fakeWS(send,instances){
  return class extends EventTarget{
    constructor(url,protocols){
      super();this.readyState=0;this.protocol='';this.cid='local-cid-'+instances.length;instances.push(this);
      const u=new URL(url);assert.equal(u.origin,'wss://cloud02.invalid');assert(!u.search.includes(protocols[1]));
      this.q=Object.fromEntries(u.searchParams);this.protocols=protocols;this.path=u.pathname;
      void this.event('CONNECT').then(r=>{
        if(this.readyState!==0)return;
        if(!r.ok){this.dispatchEvent(new Event('error'));return;}
        this.readyState=1;this.protocol=r.headers.get('sec-websocket-protocol');this.dispatchEvent(new Event('open'));
      }).catch(()=>this.close());
    }
    event(kind,body=''){return send({path:this.path,httpMethod:'GET',requestContext:{eventType:kind,connectionId:this.cid},queryStringParameters:this.q,
      headers:{'sec-websocket-protocol':this.protocols.join(',')},body});}
    send(body){void this.event('MESSAGE',body).then(async r=>{const data=await r.text();if(this.readyState===1)this.dispatchEvent(new MessageEvent('message',{data}));}).catch(()=>this.close());}
    close(){if(this.readyState===3)return;this.readyState=3;this.dispatchEvent(new Event('close'));void this.event('DISCONNECT').catch(()=>{});}
  };
}
function provider(fixture,cred,send,extra={}){
  return new YandexProvider({trustedEndpoint:origin,trustedAccount:account,tokenProvider:()=>({token:cred.token,expiresAt:fixture.until*1000}),
    fetchImpl:rpcFetch(send),...extra});
}
test('HTTPS adapter request construction via loopback HTTP bridge, durable retry and server restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'cloud02-'));let b,p1,p2,reader;
  try{
    b=await bridge(dir);const fixture=JSON.parse(readFileSync(join(dir,'fixture.json'),'utf8'));
    const m=fixture.credentials.master1,p=fixture.credentials.player;
    let drop=true;
    p1=provider(fixture,m,b.send,{fetchImpl:rpcFetch(b.send,x=>x.action==='submit'&&drop&&(drop=false,true))});
    p2=provider(fixture,p,b.send);
    assertProvider(p1);await p2.connect(config,p.scope);
    const box=new DurableOutbox(mem(),m.scope),s=new CloudSession(p1,box,config,m.scope);
    assert.equal(await s.connect(),true);
    const state=await p1.readState(m.scope);
    assert.equal((await p2.readState(p.scope)).state.privateMarker,undefined);
    assert.equal(state.state.privateMarker,'synthetic-master-only');
    const op=makeOperation({scope:m.scope,epoch:state.epoch,baseRevision:0,kind:'test.increment',payload:{amount:1}});
    box.enqueue(op);assert.equal((await s.flush()).state,'degraded');assert.equal(box.pending().length,1);
    assert.equal((await p2.readState(p.scope)).state.counter,1);
    await p1.disconnect();await p2.disconnect();await b.stop();
    b=await bridge(dir);
    p1=provider(fixture,m,b.send);reader=provider(fixture,p,b.send);
    const resumed=new CloudSession(p1,box,config,m.scope);
    await reader.connect(config,p.scope);assert.equal(await resumed.connect(),true);
    assert.equal((await resumed.flush()).sent,0);assert.equal(box.pending().length,0);
    assert.equal((await reader.readState(p.scope)).state.counter,1);
    assert.equal((await p1.getReceipt(m.scope,op)).status,'applied');
    await assert.rejects(p1.getReceipt(m.scope,{...op,createdAt:op.createdAt+1}),code('id_collision'));
    await assert.rejects(reader.createCampaign(p.scope),code('unavailable'));
    assert.equal((await reader.getUsage(p.scope)).payable.quality,'unavailable');
  }finally{await p1?.disconnect();await p2?.disconnect();await reader?.disconnect();await b?.stop();rmSync(dir,{recursive:true,force:true});}
});
test('endpoint mismatch and client quota fail closed',async()=>{
  let supplied=0,requests=0;
  const s={providerId:'yandex',accountRef:account,campaignId:'campaign',actorId:'actor'};
  const p=new YandexProvider({trustedEndpoint:origin,trustedAccount:account,tokenProvider:()=>{supplied++;return {token:'A'.repeat(43),expiresAt:Date.now()+10000};},
    fetchImpl:async()=>{requests++;return new Response('{"online":true}',{status:200});},maxCalls:1});
  await assert.rejects(p.connect(connectionConfig({...config,endpoint:'https://evil.invalid'}),s),code('invalid'));
  assert.equal(supplied,0);
  await p.connect(config,s);assert.equal(requests,1);
  await assert.rejects(p.health(),code('quota'));assert.equal(requests,1);
  await assert.rejects(p.connect(config,s),code('quota'));assert.equal(requests,1);
});
test('locally simulated Gateway WS: scoped watch, network switch and cursor resume',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'cloud02-ws-'));let b,a,p;
  try{
    b=await bridge(dir);const f=JSON.parse(readFileSync(join(dir,'fixture.json'),'utf8'));
    const m=f.credentials.master1,g=f.credentials.player,instance=[],states=[],statuses=[];
    a=provider(f,m,b.send);p=provider(f,g,b.send,{WebSocketImpl:fakeWS(b.send,instance),pollMs:500,random:()=>0});
    await a.connect(config,m.scope);await p.connect(config,g.scope);
    p.startWatch(g.scope,0,s=>states.push(s),s=>statuses.push(s));
    await waitFor(()=>states.length>0);
    const snap=await a.readState(m.scope);
    const o=makeOperation({scope:m.scope,epoch:snap.epoch,baseRevision:snap.revision,kind:'test.increment',payload:{amount:1}});
    assert.equal((await a.submit(o)).status,'applied');
    await waitFor(()=>states.some(s=>s.state.counter===1));
    instance[0].close();
    await waitFor(()=>instance.length===2&&statuses.filter(x=>x==='online').length===2);
    assert(statuses.includes('reconnecting'));
    const snap2=await a.readState(m.scope);
    await a.submit(makeOperation({scope:m.scope,epoch:snap2.epoch,baseRevision:snap2.revision,kind:'test.increment',payload:{amount:1}}));
    await waitFor(()=>states.some(s=>s.state.counter===2));
    p.pauseTransport();assert.equal(instance[1].readyState,3);
  }finally{await a?.disconnect();await p?.disconnect();await b?.stop();rmSync(dir,{recursive:true,force:true});}
});
