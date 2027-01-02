'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'279'};
  const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
  const ctx=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console:{warn(){},log(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,location:window.location,navigator:{onLine:false},crypto:require('crypto').webcrypto,URL,URLSearchParams});
  window.window=window;window.document=document;
  for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','campaign-public.js','net.js','party.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  const D=window.SW;
  D.toast=(...a)=>messages.push(a[0]);D.render=()=>{};D.SND={play(){}};D.modal=s=>modals.push(s);D.mc=()=>{};
  const field=(id,v,checked=false)=>fields[id]={value:String(v),checked};
  return {D,store,fields,field,messages,modals,document};
}

(async()=>{
 const {openGameFixture,bindFixtureHero}=await import('../cloud/game-projection-fixture.mjs');
 let checks=0;const check=(n,fn)=>{fn();checks++;console.log('PASS '+n);};
 const prefix='fixture-07a-',roomId=prefix+'room',accountRef=prefix+'account',masterDid=prefix+'gm',epoch=prefix+'epoch';
 const actors=['a','b'].map(x=>({actorId:prefix+'actor-'+x,did:prefix+'did-'+x,heroId:prefix+'hero-'+x}));
 const scope=a=>({providerId:'test',accountRef,campaignId:roomId,actorId:a.actorId});
 const GM=boot(),D=GM.D;
 const room={id:roomId,code:prefix+'code',name:'Синтетическое испытание',players:actors.map(a=>({did:a.did,heroId:a.heroId,heroName:a.heroId,build:279,heroRights:{gear:true}})),npcs:[],battleVisible:true,battleEpoch:epoch,battleAutomation:{damage:false,hits:true,effects:false},rulesRev:1,rulesData:clone({rules:D.S.rules,states:D.S.states,sig:D.rulesSig()}),publicRev:1,publicData:{notes:'Общая старая запись',chronicle:[]}};
 D.S.rooms.push(room);D.partyInit(room);
 D.S.notes.push({text:'GM-PRIVATE-NOTE'});
 const gmHero=D.norm(D.mk());gmHero.id=prefix+'npc';gmHero.notes='GM-PRIVATE-HERO';D.S.chars=[gmHero];
 const hidden=D.gmMake('GM-HIDDEN-NPC','','',false);hidden.id=prefix+'hidden';hidden.combatRoomId=roomId;hidden.battleHidden=true;D.S.gm.combat.push(hidden);
 const visible=D.gmMake('GM-PRIVATE-NAME','','',false);visible.id=prefix+'visible';visible.combatRoomId=roomId;visible.battleNameHidden=true;visible.battleAlias='Незнакомец';visible.battleReveal=[{did:actors[0].did,keys:['par']}];D.S.gm.combat.push(visible);
 room.party.money=47;room.party.rev=4;
 const storage=clone(room.party.storages[0]);storage.id=prefix+'private-store';storage.name='GM-PRIVATE-STORE';storage.access='private';storage.owner={did:actors[0].did,hero:actors[0].heroId};room.party.storages.push(storage);
 room.party.locations=[{id:prefix+'hidden-camp',name:'GM-HIDDEN-CAMP',hidden:true,knownHeroes220:[{did:actors[0].did,hero:actors[0].heroId}]}];
 assert(D.partyTest.hostCommand(room,'@master',{type:'clockInit',day:1,time:'12:00',id:prefix+'clock'}).ok);
 const adapter=openGameFixture({fixtureOnly:true,D,accountRef,campaignId:roomId,masterDid,actors});
 const opts={epoch,revision:7,eventCursor:7};
 const P=adapter.capture(scope(actors[0]),opts),Q=adapter.capture(scope(actors[1]),opts);
 check('exact canonical room, actor, epoch and revisions',()=>{assert.equal(P.room.roomId,roomId);assert.equal(P.actor.heroId,actors[0].heroId);assert.equal(P.party.rev,room.party.rev);assert.equal(P.revision,7);assert.equal(P.epoch,epoch);});
 check('existing rules and automation respected',()=>{assert.equal(P.room.rulesData.sig,D.rulesSig());assert.deepEqual(P.battle.automation,{damage:false,hits:true,effects:false});});
 check('shared property and calendar use existing projections',()=>{assert.equal(P.party.money,47);assert.equal(Q.party.money,47);assert.equal(P.party.clock.id,room.party.clock.id);assert.equal(Q.party.clock.id,room.party.clock.id);});
 check('private store and hidden camp excluded for other player',()=>{assert(P.party.storages.some(s=>s.id===storage.id));assert(!Q.party.storages.some(s=>s.id===storage.id));assert(!JSON.stringify(Q).includes('GM-PRIVATE-STORE'));assert(!JSON.stringify(Q).includes('GM-HIDDEN-CAMP'));});
 check('private hero and notes, raw GM snapshot and hidden NPC never sent',()=>{for(const p of [P,Q]){const raw=JSON.stringify(p);for(const secret of ['GM-PRIVATE-NOTE','GM-PRIVATE-HERO','GM-HIDDEN-NPC'])assert(!raw.includes(secret));assert(!Object.hasOwn(p,'chars'));assert(!p.battle.order.some(x=>x.id===hidden.id));}});
 check('existing battle reveal is individual and hidden name remains an alias',()=>{
  const x=P.battle.order.find(x=>x.id===visible.id),y=Q.battle.order.find(x=>x.id===visible.id);
  assert(x&&y);assert.equal(x.name,'Незнакомец');assert.equal(y.name,'Незнакомец');assert(Object.hasOwn(x,'targetParry'));assert(!Object.hasOwn(y,'targetParry'));assert(!JSON.stringify(Q).includes('GM-PRIVATE-NAME'));
 });
 check('legacy shared notes migrate without loss, no change to authoritative record',()=>{assert.equal(P.room.publicData.notesEntries[0].text,'Общая старая запись');assert.equal(P.room.publicData.notesEntries[0].id,'legacy-notes');assert.equal(room.publicData.notes,'Общая старая запись');});
 check('scope, account, campaign, role, actor spoof and real provider refused',()=>{for(const s of [{...scope(actors[0]),actorId:masterDid},{...scope(actors[0]),campaignId:prefix+'other'},{...scope(actors[0]),accountRef:prefix+'other'},{...scope(actors[0]),providerId:'yandex'}])assert.throws(()=>adapter.capture(s,opts));assert.throws(()=>openGameFixture({D,accountRef,campaignId:roomId,masterDid,actors}));});
 check('scoped projection detached and repeat not mutating canonical game data',()=>{const before=JSON.stringify(D.S);P.party.money=999;assert.equal(adapter.capture(scope(actors[0]),opts).party.money,47);assert.equal(JSON.stringify(D.S),before);});
 for(const a of actors){
   const H=boot(),G=H.D,c=G.norm(G.mk());c.id=a.heroId;c.name='Тестовый герой';c.notes='PERSONAL-'+a.heroId;c.money=11;c.ge=[{uid:prefix+'item-'+a.actorId,id:'rope',qty:3}];c.rulesSig=G.rulesSig();c.locked=true;G.S.chars=[c];
   const p=adapter.capture(scope(a),opts),binding=bindFixtureHero({fixtureOnly:true,D:G,scope:scope(a),projection:p,heroId:c.id});
   check('explicit local attachment keeps hero and personal data '+a.actorId,()=>{assert.equal(binding.heroId,c.id);assert.equal(G.S.chars.length,1);assert.equal(c.money,11);assert.equal(c.notes,'PERSONAL-'+a.heroId);assert.equal(c.campaign.key,G.campaignKey(p.room));assert(!JSON.stringify(p).includes(c.notes));});
   check('other actor cannot bind or rebind local hero '+a.actorId,()=>{assert.throws(()=>bindFixtureHero({fixtureOnly:true,D:G,scope:scope(a),projection:p,heroId:c.id}));assert.throws(()=>bindFixtureHero({fixtureOnly:true,D:G,scope:scope(a),projection:adapter.capture(scope(actors.find(x=>x!==a)),opts),heroId:c.id}));});
   const R=boot(H.store),J=R.D;assert(J.load());
   check('existing saved hero and binding survive F5 '+a.actorId,()=>{const h=J.get(c.id);assert.equal(J.S.chars.length,1);assert.equal(h.notes,c.notes);assert.equal(h.money,c.money);assert.equal(h.ge[0].uid,c.ge[0].uid);assert.equal(h.ge[0].qty,3);assert.equal(h.campaign.key,c.campaign.key);assert.equal(h.campaign.data.sig,c.rulesSig);});
 }
 check('legacy hero with missing campaign fields is normalized, failed save keeps original',()=>{
   const H=boot(),G=H.D,c=G.norm({id:actors[0].heroId,name:'Старый герой',notes:'legacy',money:19,rulesSig:G.rulesSig()});G.S.chars=[c];
   const p=adapter.capture(scope(actors[0]),opts),before=JSON.stringify(c);G.save=()=>false;
   assert.throws(()=>bindFixtureHero({fixtureOnly:true,D:G,scope:scope(actors[0]),projection:p,heroId:c.id}),e=>e.code==='storage');
   assert.equal(JSON.stringify(G.get(c.id)),before);
 });
 check('missing/revoked membership fails instead of producing complete snapshot',()=>{room.players[0].kicked=true;assert.throws(()=>adapter.capture(scope(actors[0]),opts));room.players[0].kicked=false;});
 check('explicitly unconnected hero presence and no write API',()=>{assert.equal(P.coverage.heroPresence,false);assert.equal(adapter.submit,undefined);});
 check('bad rules and duplicate fixture actors fail closed',()=>{
   const previous=room.rulesData;room.rulesData=null;assert.throws(()=>adapter.capture(scope(actors[0]),opts));room.rulesData=previous;
   assert.throws(()=>openGameFixture({fixtureOnly:true,D,accountRef,campaignId:roomId,masterDid,actors:[actors[0],actors[0]]}));
 });
 console.log(checks+' PASS CLOUD-07A synthetic projection');
})().catch(e=>{console.error(e);process.exitCode=1;});
