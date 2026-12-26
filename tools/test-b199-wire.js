'use strict';
// Run actual public wire handlers with isolated deterministic transport endpoints;
// no MQTT broker, encryption or real network delivery is claimed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('net.js'),cp=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
const extract=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);};
const publicSource=extract('  function publicNorm(raw)','  function onlCampaignList()'),auth=extract('  function battleAuthorized(p,m,r)','  function battleSend('),remember=extract('  function onlCampaignRemember(m, allowNew)','  function onlPeerNew(');
function endpoint({host=false,r,did,invites=[]}){
 let out=[],acks=[],storageOK=true,notify=0,local=new Map(),seq=0;let D={S:{rooms:host?[r]:[]},act:{},tabs:{},uid:()=> 'uid'+(++seq),cp,esc:x=>String(x??''),save:()=>true,toast(){},netIsGuest:()=>!host,campaignKey:x=>JSON.stringify([x.roomId,x.masterDid])};
 let onl={active:true,role:host?'host':'guest',code:'GUEST001',masterDid:'GM',sid:1};
 D.net={state:{room:r?.id||''},online:{state:onl,campaigns:()=>invites,selfDid:()=>did,campaignChanged(){}}};
 let document={addEventListener(){},querySelectorAll:()=>[],getElementById:()=>null};let ctx=vm.createContext({window:{SW:D},SW:D,document,localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},TextEncoder,TextDecoder,console,Promise,Set,setTimeout:()=>1,clearTimeout(){},onl,metadataSid:1,deviceId:()=>did,
  onlCampaignHostRoom:()=>r,onlCampaignList:()=>invites,onlConnected:()=>true,onlU8:x=>Buffer.from(x),onlB64:x=>Buffer.from(x).toString('base64'),onlUnb64:x=>Buffer.from(x,'base64'),onlSendOne:(t,to,p)=>{out.push({t,to,from:did,text:p.text});return Promise.resolve(true);},onlCampaignSave:()=>storageOK,onlNotify:()=>notify++,onlCampaignText:(v,n)=>typeof v==='string'?v.slice(0,n):'',battleViews:{},battleReq:null,battleRx:null,netRights:()=>({}),rosterNorm:x=>x||[],onlRulesRequest(){},battleRequest(){},guestChatFlush(){}});
 vm.runInContext(read('campaign-public.js'),ctx);D.publicAck=(r,v)=>{acks.push(cp(v));return true;};
 vm.runInContext(publicSource+auth+remember+'\nSW.wireTest={publicNorm,publicReady,publicEdit,publicHostEdit,publicGuestAck,publicSend,publicReceive,onlCampaignRemember};',ctx);
 return {D,ctx,onl,out,acks,fail:x=>storageOK=!x,wire:D.wireTest};
}
(async()=>{
 let r={id:'room',players:[{did:'P1',name:'Игрок'}],publicRev:1,publicData:{notes:'Старые сведения',chronicle:[]}};
 let invitation={code:'GUEST001',masterDid:'GM',roomId:'room',masterBuild:'199',publicRev:1,publicHave:0,publicData:null,roster:[]};
 const H=endpoint({host:true,r,did:'GM'}),G=endpoint({did:'P1',invites:[invitation]}),peer={did:'P1',status:'open'},cmd={id:'wire-op',entry:'wire-op',kind:'notes',action:'create',expected:0,title:'Находка',text:'Текст от игрока',gameDate:''};
 check('chronicle-only legacy snapshot is preserved without requiring a notes field',H.wire.publicNorm({chronicle:[{id:'early',title:'Старое',text:'История',at:10}]}).chronicle[0].text==='История');
 check('guest transport requires matching active campaign and metadata',G.wire.publicReady(invitation)&&!G.wire.publicReady({...invitation,masterDid:'ELSE'})&&!G.wire.publicReady({...invitation,roomId:'else'}));
 G.ctx.metadataSid=2;check('stale session metadata cannot send',!await G.wire.publicEdit(invitation,cmd));G.ctx.metadataSid=1;
 invitation.masterBuild='198';check('old master cannot receive new write operation',!await G.wire.publicEdit(invitation,cmd));invitation.masterBuild='199';
 check('explicit command sent addressably to current master',await G.wire.publicEdit(invitation,cmd)&&G.out[0].t==='publicEdit'&&G.out[0].to==='GM');
 let packet=G.out[0];
 H.wire.publicHostEdit(peer,{...packet,to:'wrong'});H.wire.publicHostEdit({...peer,kicked:true},packet);H.wire.publicHostEdit(peer,{...packet,from:'P2'});H.wire.publicHostEdit({did:'P2',status:'open'},{...packet,from:'P2'});
 check('host rejects wrong address, kicked or unrelated peer and spoofed actor',H.out.length===0&&r.publicRev===1);
 H.wire.publicHostEdit(peer,packet);
 check('host authenticates participant and emits addressed acknowledgement',r.publicData.notesEntries.some(x=>x.id===cmd.entry&&x.authorId==='guest:P1')&&H.out[0].t==='publicAck'&&H.out[0].to==='P1');
 let rev=r.publicRev;H.wire.publicHostEdit(peer,packet);
 check('duplicate command yields same persisted version and no duplicate row',r.publicRev===rev&&r.publicData.notesEntries.filter(x=>x.id===cmd.entry).length===1&&JSON.parse(H.out[1].text).result.revision===rev);
 G.wire.publicGuestAck({...H.out[0],from:'EVIL'});G.wire.publicGuestAck({...H.out[0],to:'other'});
 check('guest rejects wrong master or wrong acknowledgement destination',G.acks.length===0);
 G.wire.publicGuestAck(H.out[0]);
 check('authenticated ack requests current public revision via existing publicGet',G.acks.length===1&&invitation.publicRev===rev&&G.out.some(x=>x.t==='publicGet'&&x.to==='GM'));
 // A longer valid snapshot goes across several existing 1800-character parts.
 for(let i=0;i<7;i++){let id='bulk'+i;assert.equal(H.D.publicApply(r,null,{id,entry:id,kind:'chronicle',action:'create',expected:0,title:id,text:'Событие '.repeat(60),gameDate:'день '+i}).status,'applied');}
 invitation.publicRev=r.publicRev;
 H.out.length=0;H.wire.publicSend(peer,{from:'P1',to:'GM',text:JSON.stringify({roomId:r.id,rev:r.publicRev})});
 await new Promise(resolve=>setImmediate(resolve));let chunks=H.out.filter(x=>x.t==='publicPart');check('public snapshot fragmented by unchanged 1800/64 bounds',chunks.length>1&&chunks.length<=64&&chunks.every(x=>JSON.parse(x.text).part.length<=1800));
 const reverse=chunks.slice().reverse();
 G.wire.publicReceive({...reverse[0],from:'EVIL'});G.wire.publicReceive({...reverse[0],to:'other'});
 G.wire.publicReceive(reverse[0]);G.wire.publicReceive(reverse[0]);check('partial duplicate snapshot not accepted as complete',invitation.publicHave!==invitation.publicRev);
 G.fail(true);reverse.slice(1).forEach(m=>G.wire.publicReceive(m));check('failed snapshot persistence does not claim updated revision',invitation.publicHave!==invitation.publicRev&&invitation.publicData===null);
 G.fail(false);reverse.forEach(m=>G.wire.publicReceive(m));check('retry out of order restores exact normalized public records',invitation.publicHave===r.publicRev&&JSON.stringify(invitation.publicData)===JSON.stringify(H.D.publicWireData(r.publicData)));
 reverse.forEach(m=>G.wire.publicReceive(m));check('same revision duplicate snapshot no duplication',invitation.publicData.chronicle.length===7);
 G.onl.masterDid='NEWGM';G.wire.onlCampaignRemember({from:'NEWGM',name:'Другой мастер',text:JSON.stringify({campaign:1,id:'room',build:'199',name:'Другая кампания',publicRev:0,rulesRev:0,roster:[]})},true);
 check('reused invite code with different master invalidates old snapshot and bytes',invitation.masterDid==='NEWGM'&&invitation.publicHave===0&&invitation.publicData===null&&invitation.publicRev===0);
 // b201 optional count metadata remains exact when participant list is truncated.
 G.wire.onlCampaignRemember({from:'NEWGM',name:'Другой мастер',text:JSON.stringify({campaign:1,id:'room',build:'201',name:'Другая кампания',publicRev:0,rulesRev:0,roster:[{did:'P1'}],rosterPartial:true,rosterCount:29})},true);
 check('b201 total roster count accepted with partial roster',invitation.rosterCount===29&&invitation.rosterPartial===true);
 G.wire.onlCampaignRemember({from:'NEWGM',text:JSON.stringify({campaign:1,id:'room',build:'200',roster:[{did:'P1'}],rosterPartial:true})},true);
 check('older metadata clears stale exact total without inventing count',invitation.rosterCount===null&&invitation.rosterPartial===true);
 console.log(count+' b199 public wire checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
