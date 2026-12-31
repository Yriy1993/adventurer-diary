import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {canonical,scopeOf,connectionConfig,makeOperation,operation,assertProvider,receipt} from './contract.mjs';
import {DurableOutbox,queueKey} from './outbox.mjs';
import {createTestServer,MockProvider} from './mock-provider.mjs';
import {CloudSession} from './session.mjs';
import {measurement,usageSnapshot,assessUsage} from './finance.mjs';
const m={providerId:'test',accountRef:'acct',campaignId:'c1',actorId:'master'};
const p={...m,actorId:'player'},other={...m,campaignId:'c2'};
const config=connectionConfig({providerId:'test',accountRef:'acct'});
const store=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const code=c=>e=>e.code===c;
let n=0;
function op(scope=m,baseRevision=0,epoch='epoch-1',extras={}){
  return makeOperation({scope,baseRevision,epoch,kind:'test.increment',payload:{amount:1},...extras},
    {newId:()=>('op-'+(++n)),now:()=>123});
}
async function fixture(){
  let epoch=0;
  const server=createTestServer([{...m,role:'master'},{...p,role:'player'},{...other,role:'master'}],{newEpoch:()=>('epoch-'+(++epoch))});
  const a=new MockProvider(server),b=new MockProvider(server);
  await a.connect(config,m); await a.createCampaign(m); await b.connect(config,p);
  return {server,a,b};
}
test('configuration allowlists provider, strips credentials and rejects secret URLs',()=>{
  const c=connectionConfig({providerId:'yandex',accountRef:'a',endpoint:'https://example.invalid/',token:'ignored'});
  assert.deepEqual(c,{protocol:1,providerId:'yandex',accountRef:'a',endpoint:'https://example.invalid/'});
  for(const endpoint of ['http://example.invalid','https://u:p@example.invalid','https://example.invalid/?key=x','https://example.invalid/#x'])
    assert.throws(()=>connectionConfig({providerId:'yandex',accountRef:'a',endpoint}),code('invalid'));
  assert.throws(()=>connectionConfig({providerId:'test',accountRef:'a',endpoint:'https://example.invalid'}),code('invalid'));
  assert.throws(()=>assertProvider({connect(){}}),code('invalid'));
});
test('canonical JSON and input validation, stable IDs and payload snapshot',()=>{
  assert.equal(canonical({z:1,a:2}),canonical({a:2,z:1}));
  assert.throws(()=>canonical(JSON.parse('{"__proto__":1}')),code('invalid'));
  assert.throws(()=>canonical({x:undefined}),code('invalid'));
  const payload={amount:1};const o=op(m,0,'epoch-1',{payload});payload.amount=99;assert.equal(o.payload.amount,1);
  assert.throws(()=>operation({...o,baseRevision:-1}),code('invalid'));
  assert.throws(()=>operation({...o,payload:{text:'x'.repeat(65537)}}),code('invalid'));
});
test('durable queued IDs survive a new storage instance, receipts survive reload',async()=>{
  const {a}=await fixture(),dir=mkdtempSync(join(tmpdir(),'cloud01-')),path=join(dir,'storage.json');
  function disk(){return {getItem(k){try{return JSON.parse(readFileSync(path,'utf8'))[k]??null}catch(e){if(e.code==='ENOENT')return null;throw e;}},
    setItem(k,v){writeFileSync(path+'.tmp',JSON.stringify({[k]:v}));renameSync(path+'.tmp',path);}};}
  try{
    let q=new DurableOutbox(disk(),m);const o=op();q.enqueue(o);
    const reopen=()=>{
      const code="import {readFileSync} from 'node:fs'; import {DurableOutbox} from "+JSON.stringify(new URL('./outbox.mjs',import.meta.url).href)+"; const [path,scope]=process.argv.slice(1);const storage={getItem:k=>JSON.parse(readFileSync(path,'utf8'))[k]??null};console.log(JSON.stringify(new DurableOutbox(storage,JSON.parse(scope)).all()));";
      return JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code,path,JSON.stringify(m)],{encoding:'utf8'}));
    };
    assert.deepEqual(reopen()[0].op,o);
    q=new DurableOutbox(disk(),m);assert.deepEqual(q.pending()[0].op,o);
    const r=await a.submit(o);q.acknowledge(r);
    q=new DurableOutbox(disk(),m);assert.deepEqual(q.all()[0].receipt,r);assert.equal(q.pending().length,0);assert.deepEqual(reopen()[0].receipt,r);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('storage failure does not mutate queue or permit send, duplicate ID never replaces payload',()=>{
  const s=store(),q=new DurableOutbox(s,m),o=op();q.enqueue(o);q.enqueue(o);
  assert.equal(q.pending().length,1);assert.throws(()=>q.enqueue({...o,payload:{amount:2}}),code('id_collision'));
  s.setItem=()=>{throw Error('quota');};assert.throws(()=>q.enqueue(op()),code('storage'));assert.equal(q.pending().length,1);
  assert.throws(()=>q.enqueue(op(p)),code('invalid'));
});
test('malformed storage preserved and capacity never evicts',()=>{
  const s=store(),q=new DurableOutbox(s,m,{limit:1});q.enqueue(op());assert.throws(()=>q.enqueue(op()),code('storage'));
  s.setItem(queueKey(m),'broken');assert.throws(()=>new DurableOutbox(s,m),code('storage'));assert.equal(s.getItem(queueKey(m)),'broken');
});
test('stale writer conflict detected; scope separation',()=>{
  const s=store(),a=new DurableOutbox(s,m),b=new DurableOutbox(s,m);a.enqueue(op());
  assert.throws(()=>b.enqueue(op()),code('conflict'));
  const c=new DurableOutbox(s,p);c.enqueue(op(p));assert.equal(new DurableOutbox(s,m).pending().length,1);
});
test('mock duplicate and simultaneous identical operations; original receipt remains stable',async()=>{
  const {a,b}=await fixture(),o=op();const [r1,r2]=await Promise.all([a.submit(o),a.submit(o)]);
  assert.deepEqual(r1,r2);assert.equal((await b.readState(p)).state.counter,1);
  await a.submit(op(m,1));assert.deepEqual(await a.getReceipt(m,o),r1);
  assert.equal((await a.readState(m)).state.counter,2);
  assert.equal((await b.eventsSince(p,0)).events.length,2);
  await assert.rejects(a.getReceipt(m,{...o,payload:{amount:2}}),code('id_collision'));
});
test('simultaneous differing operations at same revision yield one apply and one rejection',async()=>{
  const {a}=await fixture();const [r,s]=await Promise.all([a.submit(op()),a.submit(op())]);
  assert.deepEqual([r.status,s.status],['applied','rejected']);assert.equal(s.reason,'revision');
  assert.equal((await a.readState(m)).state.counter,1);
});
test('player cannot write or export, no access across campaigns or unidentified actor',async()=>{
  const {a,b,server}=await fixture();const o=op(p);assert.equal((await b.submit(o)).reason,'forbidden');
  await assert.rejects(b.exportCampaign(p),code('forbidden'));
  await assert.rejects(b.readState(m),code('unauthorized'));
  await assert.rejects(new MockProvider(server).connect(config,{...other,actorId:'player'}),code('unauthorized'));
  assert.equal((await a.readState(m)).state.counter,0);
});
test('epochs fence old new operations but keep earlier receipt',async()=>{
  const {a}=await fixture(),o=op();const r=await a.submit(o);await a.rotateTestEpoch(m);
  assert.deepEqual(await a.getReceipt(m,o),r);
  const old=await a.submit(op(m,1));assert.equal(old.reason,'epoch');assert.equal((await a.readState(m)).state.counter,1);
});
test('synthetic archive restore new campaign only, no overwrite',async()=>{
  const {a,server}=await fixture();await a.submit(op());const data=await a.exportCampaign(m);
  const b=new MockProvider(server);await b.connect(config,other);
  const restored=await b.restoreCampaign(other,data);assert.equal(restored.state.counter,1);assert.equal(restored.revision,0);
  await assert.rejects(b.restoreCampaign(other,data),code('conflict'));
});
test('connection errors, no silent submission until connected',async()=>{
  const {a}=await fixture(),q=new DurableOutbox(store(),m),s=new CloudSession(a,q,config,m);
  q.enqueue(op());a.online=false;assert.equal(await s.connect(),false);assert.equal(s.state,'degraded');
  assert.equal((await s.flush()).sent,0);assert.equal(q.pending().length,1);
  a.online=true;assert.equal(await s.connect(),true);assert.equal((await s.flush()).sent,1);
  assert.equal(q.pending().length,0);
});
test('unauthorized connection enters auth_required without discarding local intents',async()=>{
  const {server}=await fixture(),bad={...m,actorId:'unknown'},q=new DurableOutbox(store(),bad);
  q.enqueue(op(bad));const s=new CloudSession(new MockProvider(server),q,config,bad);
  assert.equal(await s.connect(),false);assert.equal(s.state,'auth_required');assert.equal(q.pending().length,1);
});
test('parallel flush blocked and pause during receipt query retains intent',async()=>{
  const {a}=await fixture(),q=new DurableOutbox(store(),m),s=new CloudSession(a,q,config,m);q.enqueue(op());await s.connect();
  let resolve;const orig=a.getReceipt.bind(a);a.getReceipt=()=>new Promise(r=>{resolve=r;});
  const run=s.flush();await assert.rejects(s.flush(),code('conflict'));s.setPaused(true);
  assert.throws(()=>s.setPaused(false),code('conflict'));resolve(null);assert.equal((await run).sent,0);assert.equal(q.pending().length,1);
  a.getReceipt=orig;assert.equal((await a.readState(m)).state.counter,0);
});
test('committed reply lost, recreate client and reconcile receipt without second send',async()=>{
  const {a,server}=await fixture(),storage=store();let q=new DurableOutbox(storage,m),s=new CloudSession(a,q,config,m);
  const o=op();q.enqueue(o);await s.connect();a.loseNextResponse=true;await s.flush();assert.equal(q.pending().length,1);assert.equal(s.state,'degraded');
  const b=new MockProvider(server);q=new DurableOutbox(storage,m);s=new CloudSession(b,q,config,m);
  await s.connect();assert.equal((await s.flush()).sent,0);assert.equal(q.pending().length,0);assert.equal((await b.readState(m)).state.counter,1);
});
test('receipt save failure after server success preserves pending; retry does not resubmit',async()=>{
  const {a}=await fixture(),storage=store(),q=new DurableOutbox(storage,m),s=new CloudSession(a,q,config,m);
  q.enqueue(op());await s.connect();const write=storage.setItem;storage.setItem=()=>{throw Error('quota')};
  await s.flush();assert.equal(q.pending().length,1);assert.equal((await a.readState(m)).state.counter,1);
  storage.setItem=write;await s.connect();assert.equal((await s.flush()).sent,0);assert.equal(q.pending().length,0);
});
test('wrong receipt identity rejected and pending remains',async()=>{
  const {a}=await fixture(),q=new DurableOutbox(store(),m),o=op();q.enqueue(o);
  const r=await a.submit(o);assert.throws(()=>q.acknowledge({...r,scope:p}),code('invalid'));assert.equal(q.pending().length,1);
  assert.throws(()=>receipt({...r,revision:99},o),code('invalid'));
  q.acknowledge(r);assert.throws(()=>q.acknowledge({...r,status:'rejected',reason:'epoch'}),code('conflict'));
});
test('stale epoch/revision without receipt blocks flush for review; does not rewrite operation',async()=>{
  const {a}=await fixture(),q=new DurableOutbox(store(),m),o=op(),s=new CloudSession(a,q,config,m);
  q.enqueue(o);await a.rotateTestEpoch(m);await s.connect();assert.equal((await s.flush()).sent,0);
  assert.equal(s.state,'conflict');assert.deepEqual(q.pending()[0].op,o);assert.equal((await a.readState(m)).state.counter,0);
});
test('real rejection persisted; later entries wait for explicit review',async()=>{
  const {b}=await fixture(),q=new DurableOutbox(store(),p),s=new CloudSession(b,q,config,p);
  q.enqueue(op(p));q.enqueue(op(p));await s.connect();await s.flush();
  assert.equal(q.all()[0].receipt.reason,'forbidden');assert.equal(s.state,'conflict');assert.equal(q.pending().length,1);
  await s.connect();assert.equal((await s.flush()).sent,0);assert.equal(q.pending().length,1);
});
test('budget pause leaves local intent durable; resume explicit',async()=>{
  const {a}=await fixture(),storage=store(),q=new DurableOutbox(storage,m),s=new CloudSession(a,q,config,m);
  q.enqueue(op());await s.connect();s.applyUsage(assessUsage(usage({payable:actual(50)}),{currency:'RUB',amount:50},{now:stamp}));assert.equal((await s.flush()).sent,0);
  assert.equal(s.state,'paused');assert.equal(new DurableOutbox(storage,m).pending().length,1);
  s.setPaused(false);assert.equal((await s.flush()).sent,0);await s.connect();assert.equal((await s.flush()).sent,1);
});
const stamp=100000;
const actual=v=>measurement(v,'actual',stamp),estimated=v=>measurement(v,'estimate',stamp),missing=measurement(null,'unavailable');
function usage(values={}){return {providerId:'test',accountRef:'acct',currency:'RUB',scope:'account',updatedAt:stamp,billingPeriodStart:0,billingPeriodEnd:200000,quotas:[{id:'RU',unit:'RU',periodStart:0,periodEnd:200000,consumed:actual(70),freeLimit:actual(100)}],
  charges:actual(.00004),discounts:actual(.00004),grantsApplied:actual(0),grantRemaining:actual(4000),payable:actual(0),forecast:estimated(45),...values};}
test('finance keeps charges, discounts, grant, payable, forecast and quality separate',()=>{
  const u=usageSnapshot(usage());assert.equal(u.charges.value,.00004);assert.equal(u.payable.value,0);assert.equal(u.forecast.quality,'estimate');
  assert.throws(()=>measurement(0,'unavailable'),code('invalid'));assert.throws(()=>measurement(0,'actual'),code('invalid'));
});
test('quota 70/90/100 and budget 50 thresholds, forecast conservatively pauses',()=>{
  const budget={currency:'RUB',amount:50};
  const u=assessUsage(usage(),budget,{now:stamp});assert.deepEqual(u.warnings.map(x=>[x.kind,x.level]),[['RU',70],['budget-forecast',90]]);assert.equal(u.shouldPause,false);
  const v=assessUsage(usage({payable:actual(50),forecast:estimated(51)}),budget,{now:stamp});assert.equal(v.shouldPause,true);
  const q=usage().quotas[0];assert.equal(assessUsage(usage({quotas:[{...q,consumed:actual(100)}]}),budget,{now:stamp}).shouldPause,true);
});
test('unavailable/stale billing is visible, not inferred zero; zero limit handled',()=>{
  const budget={currency:'RUB',amount:50};
  const u=assessUsage(usage({payable:missing,forecast:missing}),budget,{now:stamp+1000,maxAgeMs:100});
  assert.equal(u.incomplete,true);assert.equal(u.stale,true);assert.equal(u.shouldPause,true);assert.equal(u.checks.find(c=>c.kind==='budget-payable').percent,null);
  assert.equal(assessUsage(usage({quotas:[{...usage().quotas[0],freeLimit:actual(0)}]}),budget,{now:stamp}).shouldPause,true);
});
test('billing from another account cannot pause this session; limited provider with unknown data pauses',async()=>{
  const {a}=await fixture(),q=new DurableOutbox(store(),m),s=new CloudSession(a,q,config,m);
  const assessment=assessUsage(usage({accountRef:'second',payable:actual(50)}),{currency:'RUB',amount:50},{now:stamp});
  assert.throws(()=>s.applyUsage(assessment),code('invalid'));
  await s.connect();s.applyUsage(assessUsage(await a.getUsage(m),{currency:'RUB',amount:50}));assert.equal(s.state,'paused');
});
test('mock usage reports unavailable, not invented free consumption',async()=>{
  const {a}=await fixture();const u=await a.getUsage(m);assert.equal(u.payable.quality,'unavailable');assert.equal(u.payable.value,null);
});
