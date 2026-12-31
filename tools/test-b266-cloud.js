'use strict';
// Local fixture tests. No network, app save, provider, or camera service.
const assert=require('node:assert/strict'),create=require('../cloud-connect.js');
let count=0,time=1000000,nonce=0;
const check=(name,fn)=>{fn();console.log('PASS '+name);count++;};
const demo=()=>create({now:()=>time,mint:()=> (++nonce).toString(16).padStart(24,'0')});
let m=demo(),r;
check('initial state never pretends connected',()=>{assert.equal(m.view().host,'idle');assert.equal(m.view().guest,'idle');assert.equal(m.issue().ok,false);});
check('start demo and issue only synthetically scoped code',()=>{m.start();r=m.issue();assert(r.ok);assert.match(r.invite.code,/^SWCLOUD1:DEMO:[0-9a-f]{24}$/);assert.equal(r.invite.expires,time+120000);});
for(const code of ['https://example.invalid','javascript:alert(1)','SWNET1:O:abc','SWCLOUD1:REAL:abc','SWCLOUD1:DEMO:bad','A'.repeat(129)])
  check('invalid input '+code.slice(0,40),()=>assert.equal(m.inspect(code).reason,'invalid'));
check('unknown code and wrong scope rejected',()=>{assert.equal(m.inspect('SWCLOUD1:DEMO:'+'f'.repeat(24)).reason,'unknown');assert.equal(m.inspect(r.invite.code,{...m.scope(),campaign:'foreign'}).reason,'unknown');assert.equal(m.inspect(r.invite.code,{...m.scope(),role:'master'}).reason,'unknown');});
check('preview not connected and cancellation leaves code unused',()=>{assert(m.inspect(r.invite.code).ok);assert.equal(m.view().guest,'preview');const p=m.begin();assert(p.ok);assert.equal(m.view().guest,'pending');m.cancel();assert.equal(m.finish(p.id).reason,'cancelled');assert.equal(m.view().guest,'idle');assert(m.inspect(r.invite.code).ok);});
check('offline confirm fails and can retry',()=>{m.setOnline(false);assert.equal(m.begin().reason,'offline');m.setOnline(true);assert(m.begin().ok);});
check('double begin blocked; wrong scope on finish does not consume',()=>{assert.equal(m.begin().reason,'pending');assert.equal(m.finish(1).reason,'cancelled');m.cancel();assert(m.inspect(r.invite.code).ok);const p=m.begin();assert.equal(m.finish(p.id,{...m.scope(),provider:'cloudflare'}).reason,'unknown');assert(m.inspect(r.invite.code).ok);});
check('valid confirm consumes exactly once',()=>{const p=m.begin();assert(m.finish(p.id).ok);assert.equal(m.view().guest,'connected');assert.equal(m.finish(p.id).reason,'cancelled');assert.equal(m.inspect(r.invite.code).reason,'already');});
check('loss and recovery of mock connectivity',()=>{m.setOnline(false);assert.equal(m.view().guest,'offline');assert.equal(m.resume().reason,'offline');m.setOnline(true);assert(m.resume().ok);assert.equal(m.view().guest,'connected');});
check('leave retains one-time receipt',()=>{m.disconnect();assert.equal(m.view().guest,'disconnected');assert.equal(m.inspect(r.invite.code).reason,'reused');});
check('revoke before accept',()=>{r=m.issue();assert(m.inspect(r.invite.code).ok);m.revoke();assert.equal(m.view().guest,'revoked');assert.equal(m.inspect(r.invite.code).reason,'revoked');});
check('replacement revokes old unused code',()=>{r=m.issue();const next=m.issue();assert.equal(m.inspect(r.invite.code).reason,'revoked');assert(m.inspect(next.invite.code).ok);r=next;});
check('expiry between preview and confirm',()=>{time+=120000;assert.equal(m.view().guest,'expired');assert.equal(m.inspect(r.invite.code).reason,'expired');});
check('expiry between begin and finish',()=>{r=m.issue();assert(m.inspect(r.invite.code).ok);let p=m.begin();time+=120000;assert.equal(m.finish(p.id).reason,'expired');});
check('revocation while pending cancels completion',()=>{r=m.issue();m.inspect(r.invite.code);let p=m.begin();m.revoke();assert.equal(m.finish(p.id).reason,'cancelled');assert.equal(m.view().guest,'revoked');});
check('revocation after acceptance removes demo session',()=>{r=m.issue();m.inspect(r.invite.code);let p=m.begin();m.finish(p.id);m.revoke();assert.equal(m.view().joined,null);assert.equal(m.view().guest,'revoked');});
check('stop invalidates all invitations, restart does not revive',()=>{r=m.issue();m.stop();assert.equal(m.view().host,'disconnected');m.start();assert.equal(m.inspect(r.invite.code).reason,'revoked');});
check('new tab/F5 cannot reuse another fixture',()=>{r=m.issue();assert.equal(demo().inspect(r.invite.code).reason,'unknown');});
check('bounded record count without replay eviction',()=>{const x=demo();x.start();for(let i=0;i<32;i++)assert(x.issue().ok);assert.equal(x.issue().reason,'limit');});
console.log(count+' b266 cloud fixture checks passed');
