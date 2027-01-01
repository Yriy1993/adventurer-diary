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
 receive:battleReceive,request:battleRequest,send:battleSend,view:battleView,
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
function encoded(g,data){const b=Buffer.from(JSON.stringify(data)).toString('base64'),n=Math.ceil(b.length/1800),id=g.w.req().id;return Array.from({length:n},(_,i)=>({from:master,to:g.did,t:'battlePart',text:JSON.stringify({roomId,id,i,n,snapshot275:Number(BUILD)>=275?'a'.repeat(32):undefined,part:b.slice(i*1800,(i+1)*1800)})}));}
async function hostParts(g,req=request(g)){const start=host.out.length;host.w.send({did:g.did,status:'open'},req);for(let i=0;i<3;i++)await new Promise(r=>setImmediate(r));return host.out.slice(start).filter(x=>x.t==='battlePart'&&x.to===g.did);}
function receiptState(g){const c=g.D.get(g.did===phone?'h':'o');return [c.res.wo,c.res.sh,g.D.S.netReceipts.length];}
(async()=>{
 const A=guest(phone,'h'),B=guest(other,'o');
 const reqA=request(A),reqB=request(B),a=await hostParts(A,reqA),b=await hostParts(B,reqB);
 check('real host produces multiple parts for both authenticated players',a.length>1&&b.length>1);
 const before=receiptState(A);
 A.w.receive(a[0]);A.w.receive(a[0]);
 A.w.receive({...a[1],from:other});A.w.receive({...b[1],to:phone});A.w.receive({...a[1],text:JSON.stringify({...JSON.parse(a[1].text),roomId:'different'})});
 check('partial/duplicate/foreign fragments do not change sheet or publish view',!A.w.view(code)&&JSON.stringify(receiptState(A))===JSON.stringify(before)&&A.w.rx().count===1);
 for(const p of a.slice(1).reverse())A.w.receive(p);
 for(const p of b.slice().reverse())B.w.receive(p);
 const once=receiptState(A),va=A.w.view(code),vb=B.w.view(code);
 check('reverse / duplicate reassembly, correct privacy projection',va?.data.order.length===14&&vb?.data.order.length===14&&va.data.order.find(x=>x.id==='e0').targetParry!==undefined&&vb.data.order.find(x=>x.id==='e0').targetParry===undefined);
 check('addressed damage actually applies to one sheet only',once[2]===1&&JSON.stringify(once)!==JSON.stringify(before)&&receiptState(B)[2]===0);
 a.forEach(A.w.receive);check('replay of complete same request cannot apply another wound',JSON.stringify(receiptState(A))===JSON.stringify(once));
 const a2=await hostParts(A);a2.reverse().forEach(A.w.receive);check('same damage in new snapshot returns persisted receipt without double application',JSON.stringify(receiptState(A))===JSON.stringify(once));
 const F=guest(phone,'h',A.store),f=await hostParts(F);f.forEach(F.w.receive);check('F5 restores receipt and repeat is idempotent',JSON.stringify(receiptState(F))===JSON.stringify(once));
 // The old historical test conflated reordering with the intentional dirty rule.
 const pending=await hostParts(A),oldId=A.w.req().id,oldView=A.w.view(code).data;
 A.w.receive(pending[0]);A.w.dirty({from:master,to:phone,t:'battleDirty',text:roomId});
 check('dirty snapshot keeps partial until complete',A.w.req().id===oldId);
 pending.slice(1).reverse().forEach(A.w.receive);
 check('dirty completion does not adopt outdated data and requests a fresh ID',A.w.req().id!==oldId&&!A.w.view(code).fresh&&JSON.stringify(A.w.view(code).data)===JSON.stringify(oldView));
 (await hostParts(A,{from:phone,to:master,text:JSON.stringify({roomId,id:A.w.req().id})})).forEach(A.w.receive);
 check('fresh request after dirty restores authoritative view',A.w.view(code).fresh);
 // Defect evidence: conflicting first chunk from another snapshot, same request
 // ID and length, used to overwrite the first chunk and publish a hybrid.
 request(A);const original=M.netBattleSnapshot(host.room,phone),changed=copy(original);
 const e=changed.order.find(x=>x.id==='e0');e.name='BRAVO';
 const p1=encoded(A,original),p2=encoded(A,changed),conflict=p1.findIndex((x,i)=>JSON.parse(x.text).part!==JSON.parse(p2[i].text).part);
 const conflictId=A.w.req().id,previous=JSON.stringify(A.w.view(code).data),wounds=receiptState(A);
 check('valid same-ID alternative snapshot differs in exactly one chunk',p1.length===p2.length&&conflict>=0&&p1.filter((x,i)=>JSON.parse(x.text).part!==JSON.parse(p2[i].text).part).length===1);
 A.w.receive(p1[conflict]);A.w.receive(p2[conflict]);p1.filter((_,i)=>i!==conflict).forEach(A.w.receive);
 check('conflicting duplicate abandons request without publishing hybrid',A.w.req()?.id!==conflictId&&JSON.stringify(A.w.view(code).data)===previous&&JSON.stringify(receiptState(A))===JSON.stringify(wounds)&&!A.w.view(code).fresh);
 // Independent mismatch n must not reset an assembler into another packet.
 if(!A.w.req())request(A);const mismatch=encoded(A,original),mismatchId=A.w.req().id;
 A.w.receive(mismatch[0]);A.w.receive({...mismatch[0],text:JSON.stringify({...JSON.parse(mismatch[0].text),n:mismatch.length+1})});
 check('inconsistent part count abandons ambiguous request',A.w.req()?.id!==mismatchId&&!A.w.view(code).fresh);
 // A genuinely missing fragment keeps the view unpublished. Even if a timer
 // did not run (e.g. background tab), a delayed completing part is stale.
 const late=encoded(A,original),lateId=A.w.req().id,lateBefore=JSON.stringify(A.w.view(code).data);
 A.w.receive(late[0]);A.w.expire();late.slice(1).reverse().forEach(A.w.receive);
 check('expired incomplete request is replaced without applying late parts',A.w.req()?.id!==lateId&&JSON.stringify(A.w.view(code).data)===lateBefore&&!A.w.view(code).fresh);
 // Remaining pieces of the old message cannot pollute the new assembler.
 if(!A.w.req())request(A);const newParts=encoded(A,original);late.forEach(A.w.receive);
 check('old request fragments excluded from fresh assembly',!A.w.rx()&&JSON.stringify(A.w.view(code).data)===lateBefore);
 newParts.forEach(A.w.receive);check('complete new ID accepted after timeout',A.w.view(code).fresh);
 // Duplicate actual request on master must not create another version with
 // exactly the same message ID. Timeout/reconnect always submits a new ID.
 const C=guest(phone,'h'),firstReq=request(C),first=await hostParts(C,firstReq);
 M.S.gm.combat.find(x=>x.id==='e0').battleAlias='CHARL';
 const dup=await hostParts(C,firstReq);
 check('host duplicate request cannot emit conflicting snapshot bytes',first.length>1&&(dup.length===0||JSON.stringify(dup)===JSON.stringify(first)));
 host.w.reconnect();
 const dupAfterReconnect=await hostParts(C,firstReq);
 check('same in-memory host reconnect does not produce second wire for old ID',dupAfterReconnect.length===0);
 const forged=await hostParts(C,{...firstReq,from:other,text:JSON.stringify({roomId,id:'wrong-sender'})});
 check('host rejects mismatched authenticated peer and claimed sender',forged.length===0);
 // Request IDs are scoped per recipient, not globally. A different peer may
 // legitimately have the same ID; it must receive its own private projection.
 const identicalId=JSON.parse(firstReq.text).id;
 const otherReq={from:other,to:master,text:JSON.stringify({roomId,id:identicalId})};
 const independent=await hostParts(B,otherReq);
 check('same request ID from another authorized recipient isolated',independent.length>1&&independent.every(x=>x.to===other));
 console.log(passed+' PASS / '+failed+' FAIL current controlled fragment checks');
 assert.equal(failed,0);
})().catch(err=>{console.error(err);process.exitCode=1;});
