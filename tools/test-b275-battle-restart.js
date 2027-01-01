'use strict';
// Full net.js + app6.js, with only synthetic connection/output and a deterministic
// session fixture. The real snapshot projection, partitioning, decoding,
// validation, receiver-side sheet application and persisted receipts run unchanged.
const assert=require('node:assert/strict');
const {boot,BUILD}=require('./historical-test-harness');
const master='master000001',phone='phone0000001',other='other0000001',roomId='wire-273',code='TEST2730';
let passed=0,failed=0;
function check(name,v){if(v){console.log('PASS '+name);passed++;}else{console.error('FAIL '+name);failed++;}}
const copy=x=>JSON.parse(JSON.stringify(x));
const seam=`SW.__wire273={
 setup(c){Object.assign(onl,{active:true,role:c.role,code:c.code,masterDid:c.masterDid,sid:c.sid,key:{},connectedOnce:true});memDid=c.did;
 onlCampaignList=()=>c.rows;onlCampaignHostRoom=()=>c.hostRoom;onlConnected=()=>true;
 onlSendOne=(t,to,p)=>{c.out.push({t,to,from:c.did,...p});return Promise.resolve(true);};onlNotify=()=>{};},
 receive:battleReceive,request:battleRequest,send:battleSend,view:battleView,seal:onlSeal,open:onlOpenEx,
 dirty:m=>onlGuestMsg(m),req:()=>battleReq,rx:()=>battleRx,expire:()=>{battleReq.at-=13000;},reconnect:()=>{onl.sid++;}
};`;
function make(role,did,store=new Map()){
 const h=boot({store,expose:{'net.js':seam}}),out=[],rows=role==='guest'?[{code,roomId,masterDid:master,masterBuild:BUILD}]:[];
 const room=role==='host'?{id:roomId,code,name:'synthetic',players:[],npcs:[],battleVisible:true,battleEpoch:'epoch273',battleDamageMode:'auto'}:null;
 h.D.__wire273.setup({role,did,code,masterDid:master,sid:1,rows,hostRoom:room,out});return {...h,role,did,rows,room,out,w:h.D.__wire273};
}
const status={v:1,locked:true,shaken:false,wounds:0,fatigue:0,bennies:3,pp:3,ppMax:10,formWounds:0,attackPen:0,rank:0,xp:0,pace:6,parry:5,tough:6,armor:0,size:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'}};
const host=make('host',master),M=host.D;
host.room.players=[{did:phone,heroId:'h',heroName:'Hero',build:Number(BUILD),heroStats:copy(status),heroRights:{wo:true,sh:true}},{did:other,heroId:'o',heroName:'Other',build:Number(BUILD),heroStats:copy(status),heroRights:{wo:true,sh:true}}];
M.S.rooms.push(host.room);M.partyInit(host.room);
for(const p of host.room.players){const e=M.gmMake(p.heroName,'','',true);e.id=p.heroId;e.netRef={roomId,did:p.did,heroId:p.heroId};e.side='hero';e.card={r:'Т',s:0};M.S.gm.combat.push(e);}
for(let i=0;i<12;i++){const e=M.gmMake('Enemy '+String(i).padStart(2,'0'),'','',true);e.id='e'+i;e.combatRoomId=roomId;e.side='foe';e.battleNameHidden=i===0;e.battleAlias='ALPHA';e.battleReveal=i===0?[{did:phone,keys:['par']}]:[];M.S.gm.combat.push(e);}
host.room.battleRound={number:1,phase:'active',rev:1,current:M.gmGroupKey(M.S.gm.combat[0]),done:[],memberDone:[],held:[],groups:[],requests:[]};
host.room.battleDamageRequests=[{id:'damage273',did:'master',heroId:'master',target:'h',name:'Hero',epoch:host.room.battleEpoch,status:'pending',damage:7,ap:0,delivery:{did:phone,heroId:'h'}}];
function guest(did,id,store){const g=make('guest',did,store),D=g.D;
 if(!D.load()||!D.get(id)){const c=D.norm(D.mk());c.id=id;c.name=id;c.locked=true;c.at.vigor=6;D.S.chars=[c];D.save();}
 D.campaignHero=()=>D.get(id);return g;
}
function request(g){g.w.request(false);return g.out.at(-1);}
async function hostParts(g,req=request(g),source=host){const start=source.out.length;source.w.send({did:g.did,status:'open'},req);for(let i=0;i<3;i++)await new Promise(r=>setImmediate(r));return source.out.slice(start).filter(x=>x.t==='battlePart'&&x.to===g.did);}
function receiptState(g){const c=g.D.get(g.did===phone?'h':'o');return [c.res.wo,c.res.sh,g.D.S.netReceipts.length];}
function restart(source){
 // Real saved application state, new VM / new transport map. The seam's room
 // object is rebound to the saved room (the normal host-room lookup).
 source.D.save();const h=make('host',master,source.store);assert.equal(h.D.load(),true);
 const saved=h.D.S.rooms.find(r=>r.id===roomId);assert.ok(saved);Object.assign(h.room,saved);h.D.S.rooms=[h.room];return h;
}
function part(m){return JSON.parse(m.text);}
function data(parts){return JSON.parse(Buffer.from(parts.map(part).sort((a,b)=>a.i-b.i).map(x=>x.part).join(''),'base64').toString('utf8'));}
function requestAgain(g){return {from:g.did,to:master,t:'battleGet',text:JSON.stringify({roomId,id:g.w.req().id})};}
function mutation(h,stamp){h.D.S.gm.combat.find(x=>x.id==='e0').battleAlias=stamp==='new'?'BRAVO':'ALPHA';h.D.S.gm.combat.find(x=>x.id==='e11').name=stamp==='new'?'Later 11':'Enemy 11';}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
(async()=>{
 let source=host;
 // A previously accepted view is retained during a conflicting transfer; no
 // effect/receipt application until every fragment belongs to one generation.
 const A=guest(phone,'h');let first=await hostParts(A,request(A),source);first.forEach(A.w.receive);
 check('initial complete view with addressed damage',A.w.view(code)?.fresh&&receiptState(A)[2]===1);
 for(const reverse of [false,true]){
  mutation(source,'old');let req=request(A),oldParts=await hostParts(A,req,source);
  source=restart(source);mutation(source,'new');let newParts=await hostParts(A,req,source);
  const old=data(oldParts),fresh=data(newParts),changed=oldParts.map((x,i)=>part(x).part!==part(newParts[i]).part?i:-1).filter(i=>i>=0);
  check('restart serves changed data under SAME request, with equal multi-part count',oldParts.length===newParts.length&&oldParts.length>1&&changed.length>=2&&part(oldParts[0]).id===part(newParts[0]).id);
  const before=JSON.stringify(A.w.view(code).data),wounds=receiptState(A),id=A.w.req().id;
  const cut=changed[0]+1;assert.ok(cut<oldParts.length);
  const lead=(reverse?newParts:oldParts).slice(0,cut),tail=(reverse?oldParts:newParts).slice(cut);
  // No overlapping indices, exact duplicates of the initial generation are OK.
  const mixed=data([...lead,...tail]);check('fixture hybrid parses as JSON but differs from both source snapshots',!same(mixed,old)&&!same(mixed,fresh));
  lead.forEach(A.w.receive);A.w.receive(lead[0]);tail.forEach(A.w.receive);
  check((reverse?'new→old':'old→new')+' non-overlapping chunks rejected without publishing hybrid/old view or replaying effects',A.w.req()?.id!==id&&A.w.view(code)?.fresh===false&&JSON.stringify(A.w.view(code).data)===before&&same(receiptState(A),wounds));
  check('generation ID differs after restart',typeof part(oldParts[0]).snapshot275==='string'&&part(oldParts[0]).snapshot275!==part(newParts[0]).snapshot275&&oldParts.every(x=>part(x).snapshot275===part(oldParts[0]).snapshot275)&&newParts.every(x=>part(x).snapshot275===part(newParts[0]).snapshot275));
  if(!A.w.req())request(A);const correct=await hostParts(A,requestAgain(A),source);
  [...oldParts,...newParts].forEach(A.w.receive);
  check('delayed abandoned generation does not contaminate fresh request',!A.w.rx());
  correct.slice().reverse().forEach(A.w.receive);
  check('fresh current generation completes; exact current data and addressed receipt only',A.w.view(code)?.fresh&&same(A.w.view(code).data,data(correct))&&same(receiptState(A),wounds));
  const accepted=JSON.stringify(A.w.view(code).data);[...oldParts,...newParts,...correct].forEach(A.w.receive);
  check('late full old generation and completed duplicates cannot roll back',JSON.stringify(A.w.view(code).data)===accepted&&same(receiptState(A),wounds));
  const repeat=await hostParts(A,{from:phone,to:master,text:JSON.stringify({roomId,id:part(correct[0]).id})},source);check('same-process repeated ID suppressed',repeat.length===0);
 }
 // A new guest process sharing durable receipts must acquire its own request ID.
 let pending=await hostParts(A,request(A),source);A.w.receive(pending[0]);
 const F=guest(phone,'h',A.store),fr=request(F),fp=await hostParts(F,fr,source);let oldId=part(fp[0]).id;
 pending.forEach(F.w.receive);check('pre-F5 request and partial snapshot cannot enter new guest assembler',part(pending[0]).id!==oldId&&!F.w.rx()&&!F.w.view(code));
 F.w.receive(fp[0]);F.w.reconnect();F.w.request(false);const current=await hostParts(F,requestAgain(F),source);
 fp.forEach(F.w.receive);check('reconnect discards prior sid/ID and partial data',F.w.req()?.id!==oldId&&!F.w.rx());
 current.forEach(F.w.receive);check('F5/reconnect succeeds with exact current data and persistent receipt',F.w.view(code)?.fresh&&same(F.w.view(code).data,data(current))&&same(receiptState(F),receiptState(A)));
 // New protocol cannot silently fall back to untagged fragments for a modern host.
 if(Number(BUILD)>=275){let bad=await hostParts(F,request(F),source);let id=F.w.req().id;
  const untagged=bad.map(m=>{const x=part(m);delete x.snapshot275;return {...m,text:JSON.stringify(x)}});untagged.forEach(F.w.receive);
  check('missing generation rejected for modern host',F.w.req()?.id===id&&!F.w.rx());
  F.w.receive({...bad[0],text:JSON.stringify({...part(bad[0]),snapshot275:'malformed'})});check('malformed generation rejected before buffering',F.w.req()?.id===id&&!F.w.rx());
  bad.forEach(F.w.receive);check('valid generation after invalid fragment accepted',F.w.view(code)?.fresh);
 }
 const B=guest(other,'o');const bp=await hostParts(B,request(B),source);bp.slice().reverse().forEach(B.w.receive);
 check('isolated other recipient has no revealed defense or addressed damage',B.w.view(code)?.fresh&&B.w.view(code).data.order.find(e=>e.id==='e0').targetParry===undefined&&receiptState(B)[2]===0);
 if(Number(BUILD)>=275){
  const key=await require('node:crypto').webcrypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const packet={p:'m1',id:'1:battlePart:'+Date.now().toString(36)+'zzzz',t:'battlePart',from:'m'.repeat(80),to:'g'.repeat(80),ts:Date.now(),pts:null,name:'',text:JSON.stringify({roomId:'r'.repeat(80),id:'b'.repeat(80),i:63,n:64,snapshot275:'a'.repeat(32),part:'A'.repeat(1800)})};
  const sealed=await source.w.seal(packet,key),opened=await source.w.open(sealed,key);
  check('maximum-size fragment plus generation fits existing encrypted 4000-character envelope',sealed.length<=4000&&same(opened.m,packet));console.log('Envelope size '+sealed.length+' / 4000');
 }
 console.log(passed+' PASS / '+failed+' FAIL b275 restart fragments');assert.equal(failed,0);
})().catch(err=>{console.error(err);process.exitCode=1;});
