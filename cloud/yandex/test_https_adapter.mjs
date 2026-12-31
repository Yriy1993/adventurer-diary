import test from 'node:test';
import assert from 'node:assert/strict';
import {YandexHttpsProvider} from './https_adapter.mjs';
const scope={providerId:'yandex',accountRef:'synth',campaignId:'test',actorId:'player'};
const config={providerId:'yandex',accountRef:'synth',endpoint:'https://test.invalid'};
const token='A'.repeat(43),jwt='a.b.c';
const make=(options={})=>new YandexHttpsProvider({trustedEndpoint:config.endpoint,trustedAccount:'synth',tokenProvider:()=>({token,jwt,expiresAt:Date.now()+60000}),...options});
test('HTTPS only: separate headers, no query, no WS, bounded foreground polling',async()=>{
  let timers=[],calls=[],snapshots=[];
  const provider=make({fetchImpl:async(url,opt)=>{
    calls.push(url);assert.equal(opt.headers.Authorization,'Bearer '+jwt);assert.equal(opt.headers['X-Game-Session'],token);
    assert.equal(url,'https://test.invalid/v1/rpc');assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'omit');
    const req=JSON.parse(opt.body);return new Response(JSON.stringify(req.action==='health'?{online:true}:{scope,epoch:'epoch',revision:0,eventCursor:0,state:{counter:0}}));
  },maxCalls:4,timer:(fn,ms)=>{assert(ms>=15000);const t={fn};timers.push(t);return t;},clearTimer:t=>{timers=timers.filter(v=>v!==t);}});
  await provider.connect(config,scope);provider.startWatch(scope,0,s=>snapshots.push(s));
  await new Promise(r=>setTimeout(r,5));assert.equal(snapshots.length,1);assert.equal(timers.length,1);
  await provider.resumeForeground();assert.equal(snapshots.length,2);assert.equal(timers.length,1);
  await provider.resumeForeground();assert.equal(snapshots.length,3);
  await provider.resumeForeground();assert.equal(calls.length,4);assert.equal(timers.length,0);
  assert.equal(provider.WebSocketImpl,null);await provider.disconnect();
});
test('invalid/missing JWT fails before network',async()=>{
  const provider=make({tokenProvider:()=>({token,jwt:'invalid',expiresAt:Date.now()+10000}),fetchImpl:()=>assert.fail()});
  await assert.rejects(provider.connect(config,scope),e=>e.code==='unauthorized');
});
