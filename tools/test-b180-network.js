/* Wire-level network regressions using the actual net.js functions, isolated storage/transport. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(process.argv[2]||path.join(__dirname,'../net.js'),'utf8');
const names=['onlKey','onlSeal','onlOpenEx','onlRefreshMetadata','onlCampaignRemember','guestChatRoom','guestChatRead','guestChatSave','guestChatQueue','guestChatFlush','guestChatAck','hostGuestChat','noticeRead','noticeKind','noticeReceive','noticeFlush','noticeAck','battleRoom','battleRequest','battleSnapshotView','battleReactionView','battleView','attackOutbox','battleAuthorized','battleSend','battleReceive','onlGuestMsg','onlHostMsg','onlTick'];
function extract(name){const start=src.indexOf('  function '+name+'(');if(start<0)return '';const end=src.indexOf('\n  }',start);return src.slice(start,end+4);}
let count=0;function check(name,condition){assert.ok(condition,name);console.log('PASS '+name);count++;}
const code='TEST1800', room='room-1', master='master', guest='phone', other='pc';
function env(did,role){
  const messages=[],storage=new Map(),rows=[],peers={},timers=[],toasts=[];
  let now=100000,serial=0,connected=true;
  const r={id:room,players:[{did:guest,name:'Телефон',build:'180'},{did:other,name:'ПК',build:'180'}],noticeOutbox:[]};
  const c={console,TextDecoder,Date:{now:()=>now},window:{SW_BUILD:'180',crypto:require('node:crypto').webcrypto},onl:{active:true,role,code,masterDid:master,key:true,subOk:true,sid:1,connectedOnce:true},st:{peers},SW:{S:{rooms:[r]},KEY:'sheet',CARDS:['A'],save(){},netNoticeToast:x=>toasts.push(x.text)},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},onlCampaignList:()=>rows,onlCampaignSave(){},onlCampaignText:(x,n)=>String(x||'').trim().slice(0,n),netRights:()=>({}),rosterNorm:x=>x||[],onlRulesRequest(){},publicRequest(){},onlCampaignHostRoom:()=>r,onlConnected:()=>connected,deviceId:()=>did,uid:()=>did+'-'+ (++serial),onlSendOne:(t,to,p)=>{messages.push({t,to,from:did,...p});return Promise.resolve(true);},onlNotify(){},onlPeer:d=>peers[d],onlPeerTouch:p=>{p.status='open';p.lastSeen=now;},onlPeerNew:(d,n)=>peers[d]={did:d,name:n,status:'open'},onlPeerName(){},onlHello(){},onlPresenceGo(){},onlRememberHero(){},resourceFlush(){},onlHeroChanged(){},onlJoinStop(){},onlPresStart(){},onlPhase(){},dmark(){},toast:t=>toasts.push(t),setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},onlB64:b=>Buffer.from(b).toString('base64'),onlU8:s=>Buffer.from(s),onlUnb64:s=>Buffer.from(s,'base64'),MQTT_IDS:[],onlJoinStart(){}};
  vm.createContext(c);vm.runInContext("var metadataSid=-1,metadataRefreshAt=0,metadataRefreshSid=-1,battleRx=null,battleReq=null,battleViews=Object.create(null),battlePending=null,battleTimer=null,battleSent273=new Map(),guestChatSent={},noticeSent={},CHAT_KEY='chat',NOTICE_KEY='notice',NOTICE_LIMIT=100;\n"+names.map(extract).join('\n'),c);
  if(role==='guest')rows.push({code,roomId:room,masterDid:master,masterBuild:'179',chat:true,roster:[{did:other,name:'ПК'}]});
  return {c,r,rows,peers,messages,toasts,timers,advance:n=>now+=n,connect:x=>connected=x};
}
function meta(g,build='180',chat=true){g.c.onlCampaignRemember({from:master,to:guest,name:'Мастер',text:JSON.stringify({campaign:1,id:room,build,chat,roster:[{did:other,name:'ПК'}]})},true);}
const fighter={id:'hero',name:'Герой',card:'',active:false,dead:false,owned:true,stats:['Ловкость','Смекалка','Характер','Сила','Выносливость','Шаг','Защита','Стойкость','Броня','Размер'].map(name=>({name,value:'4'})),targetSize:0,targetParry:4,targetSizeHidden:false};
const hidden={id:'foe',name:'Враг',card:'',active:true,dead:false,owned:false,stats:[],targetSizeHidden:true};
const snapshot={allies:[],order:[fighter,hidden],round:{number:1,rev:1,phase:'active'},myDamage:[{name:'Цель',status:'applied',damage:0,ap:0,noDamage:true}],battleEpoch:'epoch'};
function wire(g,data,over={}){const b=Buffer.from(JSON.stringify(data)).toString('base64'),n=Math.ceil(b.length/1800),id=g.c.battleReq.id;return Array.from({length:n},(_,i)=>({from:master,to:guest,t:'battlePart',text:JSON.stringify({roomId:room,id,i,n,part:b.slice(i*1800,(i+1)*1800),...over})}));}
async function settle(){await new Promise(r=>setImmediate(r));}
(async()=>{
  const g=env(guest,'guest');meta(g);g.c.battleRequest(false);
  wire(g,snapshot).forEach(m=>g.c.battleReceive(m));
  check('ten authorized stats accepted (b179 fails here)',g.c.battleView(code)?.data.order[0].stats.length===10);
  check('hidden defense and size remain absent',!('targetParry' in g.c.battleView(code).data.order[1])&&!('targetSize' in g.c.battleView(code).data.order[1]));
  g.c.battleRequest(false);let id=g.c.battleReq.id;const oversized=JSON.parse(JSON.stringify(snapshot));oversized.order[0].stats.push({name:'extra',value:'4'});wire(g,oversized).forEach(m=>g.c.battleReceive(m));
  check('eleven stats rejected',g.c.battleReq.id===id);
  wire(g,snapshot,{roomId:'wrong'}).forEach(m=>g.c.battleReceive(m));check('wrong room rejected',g.c.battleReq.id===id);
  wire(g,snapshot).forEach(m=>g.c.battleReceive({...m,from:'stranger'}));check('wrong sender rejected',g.c.battleReq.id===id);
  g.advance(13000);g.c.battleRequest(false);check('lost snapshot expires and retries',g.c.battleReq.id!==id);
  const large={...snapshot,order:Array.from({length:8},(_,i)=>({...fighter,id:'id'+i,name:'Actor '+i}))};
  let applies=0;g.c.SW.netCombatSnapshot=()=>applies++;
  const parts=wire(g,large);id=g.c.battleReq.id;
  check('fixture uses real multipart snapshot',parts.length>1);
  g.c.battleReceive(parts[0]);g.c.battleReceive(parts[0]);
  check('duplicate partial part cannot complete or apply',g.c.battleReq.id===id&&applies===0);
  parts.slice(1).reverse().forEach(m=>g.c.battleReceive(m));check('multi-part out-of-order with duplicate reassembles',g.c.battleView(code).data.order.length===8&&applies===1);
  parts.forEach(m=>g.c.battleReceive(m));check('completed request replay cannot reapply',applies===1);
  g.c.battleRequest(false);id=g.c.battleReq.id;
  // A freshly changed host state invalidates an in-flight multipart response.
  const staleLarge=wire(g,large);
  g.c.battleReceive(staleLarge[0]);g.c.onlGuestMsg({from:master,to:guest,t:'battleDirty',text:room});check('dirty does not discard partial response',g.c.battleReq.id===id);
  const oldApplies=applies;staleLarge.slice(1).reverse().forEach(m=>g.c.battleReceive(m));
  check('dirty during transfer schedules newer snapshot',g.c.battleReq.id!==id&&!g.c.battleView(code).fresh&&applies===oldApplies);
  wire(g,snapshot).forEach(m=>g.c.battleReceive(m));check('fresh snapshot restores actions',g.c.battleView(code).fresh);
  const h=env(master,'host');h.peers[guest]={did:guest,name:'Телефон',status:'open'};h.peers[other]={did:other,name:'ПК',status:'open'};h.c.SW.netBattleSnapshot=()=>JSON.parse(JSON.stringify(snapshot));
  g.c.battleRequest(false);h.c.battleSend(h.peers[guest],{from:guest,to:master,text:JSON.stringify({roomId:room,id:g.c.battleReq.id})});await settle();h.messages.splice(0).forEach(m=>g.c.battleReceive(m));check('host-to-guest snapshot wire',g.c.battleView(code).data.order[0].stats.length===10);
  h.r.players[0].build='179';g.c.battleRequest(false);h.c.battleSend(h.peers[guest],{from:guest,to:master,text:JSON.stringify({roomId:room,id:g.c.battleReq.id})});await settle();h.messages.splice(0).forEach(m=>g.c.battleReceive(m));check('legacy decoder gets nine stats with size modifier',g.c.battleView(code).data.order[0].stats.length===9&&g.c.battleView(code).data.order[0].targetSize===0);
  const phone=env(guest,'guest');phone.rows[0].chat=false;check('missing capability requests metadata, not fake old-version error',!phone.c.guestChatQueue('master','hello').ok&&phone.messages.some(m=>m.t==='join'&&m.to===master));meta(phone);check('master version refreshed from metadata',phone.rows[0].masterBuild==='180'&&phone.rows[0].chat);
  phone.connect(false);check('offline chat persisted',phone.c.guestChatQueue(other,'Привет').ok&&phone.c.guestChatRead().length===1&&!phone.messages.some(m=>m.t==='guestChat'));phone.connect(true);phone.c.guestChatFlush();const chat=phone.messages.find(m=>m.t==='guestChat');check('chat flushed on reconnect',!!chat);
  h.peers[guest].status='off';h.c.onlHostMsg(chat);check('known returning player accepted',h.peers[guest].status==='open'&&h.r.guestMessages.length===1);h.c.onlHostMsg(chat);check('duplicate chat not relayed twice',h.r.guestMessages.length===1&&h.r.noticeOutbox.length===1);
  const ack=h.messages.find(m=>m.t==='guestChatAck');phone.c.guestChatAck({...ack,from:'wrong'});check('wrong sender ack ignored',!phone.c.guestChatRead()[0].acked);phone.c.guestChatAck(ack);check('chat ack saved',!!phone.c.guestChatRead()[0].acked);
  const pc=env(other,'guest');meta(pc);const note=h.messages.find(m=>m.t==='notice');pc.c.noticeReceive({...note,text:JSON.stringify({...JSON.parse(note.text),roomId:'wrong'})});check('wrong-room notice ignored',pc.toasts.length===0);pc.c.noticeReceive(note);pc.c.noticeReceive(note);check('notice persisted and toasted once',pc.c.noticeRead().length===1&&pc.toasts.length===1);
  check('notice duplicate acknowledged again',pc.messages.filter(m=>m.t==='noticeAck').length===2);h.advance(15000);h.messages.length=0;h.c.onlTick();check('unacked notice retried on tick',h.messages.some(m=>m.t==='notice'));h.c.noticeAck(h.peers[other],pc.messages.find(m=>m.t==='noticeAck'));check('host marks notice delivered',!!h.r.noticeOutbox[0].acked);
  const keyH=await h.c.onlKey(code),keyG=await phone.c.onlKey(code),wrong=await phone.c.onlKey('WRONG180');
  const msg={...chat,p:'m1',ts:phone.c.Date.now()};
  const sealed=await phone.c.onlSeal(msg,keyG);
  check('unchanged encrypted m1/v2 envelope decrypts on independent host key',JSON.parse(sealed).v===2&&(await phone.c.onlOpenEx(sealed,keyH)).m.text===chat.text);
  check('wrong room key rejected',(await phone.c.onlOpenEx(sealed,wrong)).why==='dec');
  phone.advance(121000);check('expired encrypted packet rejected',(await phone.c.onlOpenEx(sealed,keyH)).why==='old');
  console.log(count+' network checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
