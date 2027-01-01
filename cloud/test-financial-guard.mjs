import test from 'node:test';
import assert from 'node:assert/strict';
import {CloudSession} from './session.mjs';
import {DurableOutbox} from './outbox.mjs';
import {MockProvider,createTestServer} from './mock-provider.mjs';
import {connectionConfig,makeOperation} from './contract.mjs';
import {applyFinancialGuard,recoverPausedReceipts} from './financial-guard.mjs';
const m={providerId:'yandex',accountRef:'acct',campaignId:'c',actorId:'master'};
const now=Date.parse('2027-01-02T00:00:00Z');
const start=Date.parse('2026-12-31T21:00:00Z'),end=Date.parse('2027-01-31T21:00:00Z');
const metric=(value,quality='actual')=>({value,quality,asOf:now});
const snapshot=()=>({providerId:'yandex',accountRef:'acct',currency:'RUB',scope:'account',timezone:'UTC+03:00',
  updatedAt:now,billingPeriodStart:start,billingPeriodEnd:end,
  quotas:Object.entries({functionCalls:'call',functionGiBH:'GiB*h',ydbRU:'RU',gatewayCalls:'request',ydbStorageGiBH:'GiB*h'})
  .map(([id,unit])=>({id,unit,periodStart:start,periodEnd:end,consumed:metric(0),freeLimit:metric(100)})),
  charges:metric(0),discounts:metric(0),grantsApplied:metric(0),grantRemaining:metric(4000),payable:metric(0),forecast:metric(100,'estimate')});
const view=()=>({paused:false,fence:1,reason:'',critical:null,snapshot:snapshot()});
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const config=connectionConfig({providerId:'yandex',accountRef:'acct',endpoint:'https://example.invalid'});
async function fixture(){
  // Existing mock provider is independent of real Yandex services.
  const scope={...m,providerId:'test'};
  const server=createTestServer([{...scope,role:'master'}],{newEpoch:()=> 'e'});
  const provider=new MockProvider(server),cfg=connectionConfig({providerId:'test',accountRef:'acct'});
  await provider.connect(cfg,scope); await provider.createCampaign(scope);
  const disk=storage(),outbox=new DurableOutbox(disk,scope),session=new CloudSession(provider,outbox,cfg,scope);
  const op=(id,rev)=>makeOperation({scope,baseRevision:rev,epoch:'e',kind:'test.increment',payload:{amount:1}},{newId:()=>id,now:()=>now});
  return {scope,provider,cfg,disk,outbox,session,op};
}
test('forecast warning alone does not pause, actual guard pause latches, never auto resumes',()=>{
  const fake={scope:m,paused:false,setPaused(x){this.paused=x}};
  assert.equal(applyFinancialGuard(fake,view(),{now}).paused,false);
  assert.equal(applyFinancialGuard(fake,{...view(),paused:true,reason:'monthly_limit'},{now}).paused,true);
  assert.equal(applyFinancialGuard(fake,view(),{now}).paused,true);
});
test('stale, malformed, missing quota, foreign scope or invalid monetary quality fail closed',()=>{
  for(const mutate of [
    v=>v.snapshot.updatedAt=now-301000,
    v=>v.snapshot.accountRef='other',
    v=>v.snapshot.quotas.pop(),
    v=>v.snapshot.charges=metric(null,'unavailable'),
    v=>v.snapshot.payable=metric(-1),
    v=>v.snapshot.quotas[0].consumed=metric(0,'estimate'),
    v=>v.snapshot.timezone='UTC',
    v=>v.snapshot.quotas[0].periodEnd=end+1]){
    const f={scope:m,paused:false,setPaused(x){this.paused=x}},v=view();mutate(v);
    assert.equal(applyFinancialGuard(f,v,{now}).paused,true);
  }
});
test('receipt-only recovery preserves absent intent and survives storage reopen',async()=>{
  const {provider,scope,cfg,disk,outbox,session,op}=await fixture();
  const a=op('applied',0),b=op('pending',1);
  outbox.enqueue(a);outbox.enqueue(b);
  await provider.submit(a); // lost response: queue still contains both original intents
  session.setPaused(true);
  let queries=0;
  const r=await recoverPausedReceipts(session,async(s,o)=>{queries++;return provider.getReceipt(s,o)});
  assert.deepEqual(r,{checked:2,acknowledged:1,remaining:1,paused:true});
  assert.equal(queries,2);
  assert.equal((await provider.readState(scope)).state.counter,1);
  const q=new DurableOutbox(disk,scope),resumed=new CloudSession(provider,q,cfg,scope);
  assert.equal(q.pending()[0].op.id,'pending');resumed.setPaused(true);
  assert.equal((await resumed.flush()).sent,0);
});
test('recovery unavailable: no queue removal, no submits, explicit cap',async()=>{
  const {session,outbox,op}=await fixture();for(let i=0;i<8;i++)outbox.enqueue(op('op-'+i,i));
  session.setPaused(true);let n=0;
  const r=await recoverPausedReceipts(session,async()=>{n++;return null});
  assert.equal(n,5);assert.equal(r.remaining,8);
  const r2=await recoverPausedReceipts(session,async()=>{throw Error('ConnectionLost')});
  assert.equal(r2.checked,1);assert.equal(outbox.pending().length,8);
  await assert.rejects(recoverPausedReceipts(session,async()=>null,{limit:6}));
});
