import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {YandexProvider} from './adapter.mjs';
import {connectionConfig,makeOperation} from '../contract.mjs';
const trusted='https://cloud02.invalid';
const account='synthetic-account';
const config=connectionConfig({providerId:'yandex',accountRef:account,endpoint:trusted});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,timeout=4000){let t=Date.now();while(!fn()){if(Date.now()-t>timeout)throw Error('timeout');await sleep(20);}}
test('native loopback WebSocket: post-commit wake, lost connection, authoritative resume',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'cloud02-native-'));let child,a,p;
  try{
    child=spawn('python',[fileURLToPath(new URL('./local_ws_bridge.py',import.meta.url)),dir],{stdio:['ignore','pipe','pipe']});
    let error='';child.stderr.on('data',x=>error+=x);
    const port=await new Promise((ok,no)=>{child.stdout.once('data',x=>ok(Number(String(x).trim())));child.once('exit',()=>no(Error(error)));child.once('error',no);});
    const f=JSON.parse(readFileSync(join(dir,'fixture.json'),'utf8'));
    let seen=[],sockets=[],status=[];
    const fetchImpl=(url,opt)=>{assert.equal(url,trusted+'/v1/rpc');return fetch('http://127.0.0.1:'+port+'/v1/rpc',opt);};
    class Socket {
      constructor(url,protocols){
        const u=new URL(url);assert.equal(u.origin,'wss://cloud02.invalid');
        const sock=new WebSocket('ws://127.0.0.1:'+port+u.pathname+u.search,protocols);sockets.push(sock);return sock;
      }
    }
    const make=cred=>new YandexProvider({trustedEndpoint:trusted,trustedAccount:account,tokenProvider:()=>({token:cred.token,expiresAt:f.until*1000}),
      fetchImpl,WebSocketImpl:Socket,pollMs:15000,random:()=>0});
    const master=f.credentials.master1,guest=f.credentials.player;
    a=make(master);p=make(guest);await a.connect(config,master.scope);await p.connect(config,guest.scope);
    p.startWatch(guest.scope,0,s=>seen.push(s),s=>status.push(s));
    await waitFor(()=>seen.length>0);
    async function increment(){
      let s=await a.readState(master.scope);return a.submit(makeOperation({scope:master.scope,epoch:s.epoch,baseRevision:s.revision,kind:'test.increment',payload:{amount:1}}));
    }
    assert.equal((await increment()).status,'applied');
    // 15s watch interval; <=4s response requires post-commit wake or initial
    // invalidation arriving with latest cursor. Wait briefly for initial watch first.
    await waitFor(()=>seen.some(s=>s.state.counter===1));
    sockets[0].close();await waitFor(()=>status.includes('reconnecting'));
    assert.equal((await increment()).status,'applied');
    await waitFor(()=>sockets.length>=2&&seen.some(s=>s.state.counter===2));
    assert(seen.every(s=>!('privateMarker' in s.state)));
  }finally{await a?.disconnect();await p?.disconnect();if(child&&child.exitCode===null){child.kill();await once(child,'exit');}rmSync(dir,{recursive:true,force:true});}
});
