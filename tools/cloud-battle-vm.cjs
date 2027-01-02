'use strict';
// Controlled VM seam, patterned after browser-b239-power-wire.js.
// Only identity/transport/DOM are fixtures; actual net.js and app handlers run.
const assert=require('node:assert/strict'),{boot}=require('./historical-test-harness');
const clone=x=>JSON.parse(JSON.stringify(x));
const seam=`
SW.__cloudBattle={
 setup(c){
   var self=c.did;
   window.cloudWire=[];
   onlSendOne=function(t,to,pl){window.cloudWire.push(Object.assign({t,to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
   deviceId=()=>self;onlConnected=()=>true;onlCampaignList=()=>c.role==='guest'?[c.room]:[];onlCampaignHostRoom=()=>c.role==='host'?SW.S.rooms[0]:null;
   st.room=c.room.id||c.room.roomId;st.peers={};
   c.peers.forEach(d=>st.peers[d]={did:d,name:d,status:'open',transport:'mqtt',lastSeen:Date.now()});
   Object.assign(onl,{active:true,role:c.role,code:c.room.code,masterDid:c.masterDid,sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});
 },
 view(data){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data,stale:false};SW.netCombatSnapshot(battleRoom(),data);},
 presence(){sendHeroPresence('test',onl.sid);},
 drain(){return window.cloudWire.splice(0);},
 tx(){return heroTx&&{rev:heroTx.rev,acked:heroTx.acked,ready:heroTx.attackReady,full:JSON.parse(heroTx.full)};},
 receive(m){
   var p=st.peers[m.from];
   if(m.t==='presence')onlRememberHero(p,m);
   else if(m.t==='heroPart')receiveHeroPart(p,m);
   else if(m.t==='heroAck')heroAttackAck(m);
   else if(m.t==='battleCmd')battleHostCommand(p,m);
   else if(m.t==='battleAck')battleAck(m);
 },
 realTurn(v){battleCommand(v);},
};`;
const powerSeam=`D.__cloudPowerRows=()=>powerCompose&&powerCompose.rows.map(e=>({id:e.id,name:e.name}));`;
function make(store=new Map(),fault={}){
 const fields={},messages=[],writes=[];
 const H=boot({store,fields,expose:{'net.js':seam,'app6.js':powerSeam},write(k,v){if(fault.before===k){delete fault.before;throw Error('before save');}store.set(k,v);writes.push({k,v});if(fault.after===k){delete fault.after;throw Error('after save');}}});
 H.D.toast=x=>messages.push(x);H.D.render=()=>{};H.D.modal=()=>{};H.D.mc=()=>{};
 let selected=[];
 H.document.querySelectorAll=s=>s.includes('[data-net-target]:checked')?selected:[];H.select=i=>selected=[{dataset:{netTarget:String(i)},checked:true}];
 return {...H,fields,messages,writes,w:H.D.__cloudBattle,fault};
}
function hostSetup(ids,actors,round=false,npc=false){
 const H=make(),D=H.D;D.S.chars=[];D.S.gm.combat=[];
 const rules={rules:clone(D.S.rules),states:clone(D.S.states),sig:D.rulesSig()};
 const r={id:ids.master.campaignId,code:'fixture-07b-battle',name:'Синтетический бой',players:actors.map(a=>({did:a.did,name:a.did,heroId:a.heroId,heroName:a.heroId,build:279})),npcs:[],battleVisible:true,battleEpoch:'fixture-07b-fight-epoch',battleDamageMode:'auto',rulesRev:1,rulesData:rules};
 D.S.rooms=[r];D.partyInit(r);
 for(const a of actors){const e=D.gmMake(a.heroId,'','',true);e.id='fighter-'+a.heroId;e.netRef={roomId:r.id,did:a.did,heroId:a.heroId};e.side='hero';e.card={r:'Т',s:0};D.S.gm.combat.push(e);}
 const n=D.gmMake('Скрытый противник','','',true);n.id='fixture-07b-npc';n.combatRoomId=r.id;n.side='foe';n.battleHidden=true;D.S.gm.combat.push(n);
 const vis=D.gmMake('Секретное имя NPC','','',true);vis.id='fixture-07b-visible-npc';vis.combatRoomId=r.id;vis.side='foe';vis.battleNameHidden=true;vis.battleAlias='Незнакомец';vis.battleReveal=[{did:actors[0].did,keys:['par']}];vis.card={r:'2',s:1};D.S.gm.combat.push(vis);
 if(npc){
  const c=D.norm(D.mk());c.id='fixture-07b-npc-hero';c.name='NPC тестовый';c.locked=true;c.notes='NPC-PRIVATE-NOTE';D.S.chars.push(c);
  const e=D.gmMake(c.name,'','',true,c.id);e.id='fixture-07b-npc-live';e.npcRef={roomId:r.id,npcId:'fixture-07b-npc-ref'};e.side='hero';r.npcs.push({id:e.npcRef.npcId,heroId:c.id,fighter:clone(e)});D.S.gm.combat.push(e);
 }
 if(round)r.battleRound={number:1,phase:'active',rev:1,current:D.gmGroupKey(D.S.gm.combat[0]),done:[],memberDone:[],held:[],groups:[],requests:[]};
 D.save();H.w.setup({role:'host',did:'fixture-07b-gm',masterDid:'fixture-07b-gm',room:r,peers:actors.map(a=>a.did)});return H;
}
function playerSetup(ids,actor,GM,round=false){
 const H=make(),D=H.D,c=D.norm(D.mk());c.id=actor.heroId;c.name=c.id;c.notes='PRIVATE-'+c.id;c.rulesSig=D.rulesSig();c.locked=true;c.at.vigor=6;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'armor'}];c.sk.spellcasting=8;c.res.pp=10;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 const r={code:'fixture-07b-battle',roomId:ids.master.campaignId,masterDid:'fixture-07b-gm',name:'Синтетический бой',masterBuild:279,rulesData:clone(GM.D.S.rooms[0].rulesData),rulesRev:1,rulesHave:1};
 assert(D.bindCampaignHero(c,r));if(round)D.combatBegin(c,true);D.save();
 H.w.setup({role:'guest',did:actor.did,masterDid:r.masterDid,room:r,peers:[r.masterDid]});return {...H,r};
}
async function presence(P,GM){
 P.w.presence();for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
 const packets=P.w.drain().filter(x=>['presence','heroPart'].includes(x.t));
 packets.forEach(GM.w.receive);for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
 const ack=GM.w.drain().filter(x=>x.t==='heroAck');ack.forEach(P.w.receive);
 assert(P.w.tx()?.acked&&P.w.tx()?.ready,JSON.stringify(P.w.tx()));
 return packets;
}
function castArmor(P,target){
 const D=P.D,c=D.cur();D.ui.castTicket249={hero:c.id,pid:'armor',hand:'',ticket:D.netPowerTicket249(c)};
 P.fields['cp-roll']={value:'8'};P.fields['cp-final']={checked:true};P.fields['cp-self']={checked:false};P.fields['cp-mode253']={value:'target'};
 D.act.castapply('armor',{dataset:{n:''}});
 const rows=D.__cloudPowerRows();assert(rows,JSON.stringify(P.messages));let i=rows.findIndex(x=>x.id===target);assert(i>=0,JSON.stringify(rows));P.select(i);D.act.netpowerapply();
 const row=D.S.netAttackOutbox[0];assert(row,JSON.stringify(P.messages));return clone(row.payload);
}
module.exports={make,hostSetup,playerSetup,presence,castArmor,clone};
