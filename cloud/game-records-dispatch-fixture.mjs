// Test-only adapter; same guarded compact contract. Canonical existing handlers
// own rules, game clock and public records. No runtime network client.
import {CloudError,canonical,operation,equalScope,receipt as verifyReceipt} from './contract.mjs';
import {fingerprint,planPagedFinish,TTL} from './game-paging-fixture.mjs';
import {DurableOutbox} from './outbox.mjs';
const wire=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>canonical(wire(a))===canonical(wire(b));
const fail=(code,msg)=>{throw new CloudError(code,msg);};
export function recordsMasterFixture({H,scope,epoch,actors,fixtureOnly}){
 const D=H.D,room=()=>D.S.rooms[0],saved=()=>JSON.parse(H.store.get(D.KEY)).rooms[0];
 if(fixtureOnly!==true||!scope.campaignId.startsWith('fixture-07b-')||typeof D.__recordsCapture!=='function'||D.S.rooms.length!==1||room().id!==scope.campaignId||actors.some(a=>!room().players.some(p=>p.did===a.did&&p.heroId===a.heroId)))fail('forbidden','fixture');
 function receipt(r,j){
  const cmd=j.op.payload.command;
  if(cmd.type==='publicEdit')return r.publicReceipts?.find(x=>x.actor===j.actor&&x.id===cmd.id);
  if(cmd.type==='rulesCapture'){
   if(r.rulesRev<=cmd.expected||r.rulesData?.sig!==cmd.sig||!same(r.rulesData,j.rules))return null;
   return {id:cmd.id,result:{status:'applied'}};
  }
  return r.party.receipts.find(x=>x.did==='@master'&&x.id===cmd.id);
 }
 function result(rc,cmd){
  if(cmd.type.startsWith('clock'))return rc.result;
  const ok=rc.result.status==='applied';return {ok,status:ok?'applied':'rejected',why:ok?'':rc.result.status};
 }
 function views(r,row){return actors.map(a=>({actorId:a.actorId,view:wire({...D.partyTest.view(r,a.did,[],0),campaignRules:{rulesRev:r.rulesRev,rulesData:r.rulesData},publicRecords:{publicRev:r.publicRev,publicData:D.publicWireData(r.publicData)},recordsReceipt:row?.op.scope.actorId===a.actorId?receipt(r,row):null})}));}
 function durable(claim){
  const r=saved(),j=r.cloud07bRecords?.find(x=>x.claimId===claim.claimId);
  if(!j)return null;
  if(!same(j.op,claim.intent)||j.fp!==claim.intentFingerprint)fail('id_collision','journal');
  const rc=receipt(r,j);if(!rc)fail('storage','missing actual receipt');return {r,j,rc};
 }
 function outbound(claim){
  const d=durable(claim);if(!d||!same(room(),d.r))fail('storage','reload canonical');
  const {r,j,rc}=d;return operation({scope,id:j.finishId,epoch,baseRevision:j.op.baseRevision,kind:'game.finish',createdAt:j.op.createdAt,payload:{actorId:j.op.scope.actorId,operationId:j.op.id,fingerprint:j.fp,claimId:j.claimId,result:result(rc,j.op.payload.command),views:views(r,j)}});
 }
 return {initialViews:()=>views(room(),null),dispatch(claim){
  const op=operation(claim.intent),r=room(),cmd=op.payload.command,a=actors.find(x=>x.actorId===op.scope.actorId),master=op.kind==='game.master.records'&&equalScope(op.scope,scope);
  if(claim.phase!=='claimed'||fingerprint(op)!==claim.intentFingerprint||op.epoch!==epoch||op.scope.campaignId!==scope.campaignId||(!master&&(op.kind!=='game.records'||!a||a.heroId!==cmd.hero||cmd.type!=='publicEdit')))fail('forbidden','intent');
  if(durable(claim))return outbound(claim);
  const old=wire(D.S),journal=r.cloud07bRecords||[];
  if(!same(r,saved())||journal.some(x=>!x.ack)||journal.length>=12||r.party.rev!==claim.partyRevision)fail('conflict','canonical');
  const j={op:wire(op),claimId:claim.claimId,fp:claim.intentFingerprint,finishId:'finish:'+claim.claimId,ack:false,actor:master?'@master':'guest:'+a.did};
  if(cmd.type==='rulesCapture'){
   if(r.rulesRev!==cmd.expected||D.rulesSig()!==cmd.sig)fail('conflict','rules changed');
   j.rules=wire({rules:D.S.rules,states:D.S.states||{},sig:D.rulesSig()});
  }
  r.cloud07bRecords=journal.concat([j]);
  try{
   if(cmd.type==='publicEdit'){const {type,hero,...c}=cmd;D.publicApply(r,master?null:a.did,c);}
   else if(cmd.type==='rulesCapture')D.__recordsCapture(r);
   else D.partyTest.hostCommand(r,'@master',cmd);
  }catch(e){}
  const d=durable(claim);
  if(!d){D.S=old;fail('storage','no persisted result');}
  if(!same(room(),d.r))fail('storage','reload committed result');
  return outbound(claim);
 },recover:outbound,plan(claim){
  const f=outbound(claim),j=room().cloud07bRecords.find(x=>x.claimId===claim.claimId);
  if(!j.paging){j.paging={seq:1,expiresAt:claim.claimAt+TTL,sections:true};if(!D.save())fail('storage','paging');}
  return planPagedFinish(f,claim,j.paging);
 },confirm(claim,reply){
  const f=outbound(claim),j=room().cloud07bRecords.find(x=>x.claimId===claim.claimId),op=planPagedFinish(f,claim,j.paging).finish;
  if(reply.phase!=='terminal'||reply.fingerprint!==fingerprint(op)||verifyReceipt(reply.receipt,op).status!=='applied'||!same(reply.gameResult,f.payload.result))fail('conflict','result');
  j.ack=true;if(!D.save())fail('storage','ack');
 }};
}
export function recordsPlayerFixture({H,r,scope,epoch,actor,fixtureOnly}){
 const D=H.D,storage={getItem:k=>H.store.get(k)??null,setItem:(k,v)=>H.store.set(k,v)},box=new DurableOutbox(storage,scope,{limit:16});
 if(fixtureOnly!==true||typeof D.__recordsCache!=='function'||scope.actorId!==actor.actorId||D.S.chars.length!==1||D.S.chars[0].id!==actor.heroId)fail('forbidden','fixture');
 function view(s){
  if(!equalScope(s.scope,scope)||s.epoch!==epoch||s.state.mode!=='synthetic-game-fixture')fail('forbidden','scope');
  const v=s.state.party,l=D.partyTest.local(r,true);
  if(v.me!==actor.did||s.revision<(l.recordsCloudRevision||0))fail('conflict','revision');
  const rules=v.campaignRules,records=v.publicRecords;
  Object.assign(r,{rulesData:wire(rules.rulesData),rulesRev:rules.rulesRev,rulesHave:rules.rulesRev,publicData:wire(records.publicData),publicRev:records.publicRev,publicHave:records.publicRev});
  if(!D.__recordsCache(r))fail('storage','campaign cache');
  D.syncCampaignHero(r);D.partyGuestMessage(r,wire(v));
  D.partyTest.local(r,true).recordsCloudRevision=s.revision;
  if(!D.save())fail('storage','game view');
  const c=JSON.parse(H.store.get(D.KEY)).chars[0];if(c.campaign.rev!==rules.rulesRev)fail('storage','actual hero rules not synced');
  return v;
 }
 return {view,prepare(cmd){const op=operation({scope,id:cmd.id,epoch,baseRevision:D.partyTest.local(r,true).recordsCloudRevision||0,kind:'game.records',payload:{command:{...cmd,type:'publicEdit',hero:actor.heroId}},createdAt:Date.now()});box.enqueue(op);return op;},
 terminal(op,reply,snapshot){const v=view(snapshot),rc=v.recordsReceipt;if(!rc||rc.id!==op.id||rc.actor!=='guest:'+actor.did||reply.fingerprint!==fingerprint(op)||reply.phase!=='terminal')fail('conflict','receipt');box.acknowledge(verifyReceipt(reply.receipt,op));return rc.result;},outbox:box};
}
