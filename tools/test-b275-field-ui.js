'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  let fail=false;const fields={},messages=[],modals=[],clicks=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:fs.readFileSync(path.join(root,'index.html'),'utf8').match(/var BUILD = '(\d+)'/)[1]};
  const document={getElementById:id=>fields[id]||null,addEventListener(type,fn){if(type==='click')clicks.push(fn)},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
  const ctx=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');store.set(k,v)}},console:{warn(){},log(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,location:window.location,navigator:{onLine:false},crypto:require('crypto').webcrypto,URL,URLSearchParams});
  window.window=window;window.document=document;
  for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','net.js','party.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  const D=window.SW;
  D.toast=(...a)=>messages.push(a[0]);D.render=()=>{};D.SND={play(){}};D.modal=s=>{modals.push(s);};D.mc=()=>{modals.length=0;for(const k of Object.keys(fields))delete fields[k];};D.fatal=e=>{throw e};
  const field=(id,v,checked=false)=>fields[id]={value:String(v),checked};
  return {D,store,fields,field,messages,modals,document,clicks,fail:x=>fail=x};
}
function hero(H,id='caster',strength=8,vigor=8){
 const D=H.D,c=D.norm(D.mk());c.id=id;c.name=id;c.locked=true;c.at.strength=strength;c.at.vigor=vigor;c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'growthShrink'},{id:'boostLower'},{id:'armor'}];c.sk.spellcasting=8;c.res.pp=30;D.S.chars.push(c);D.ui.id=c.id;D.ui.v='editor';return c;
}
function tap(H,html,action,id,slot){
 // The actual rendered button's data attributes feed the production click
 // dispatcher. This is a DOM fixture, not a Playwright/browser result.
 const tag=[...html.matchAll(/<button\b[^>]*>/g)].map(x=>x[0]).find(x=>x.includes('data-a="'+action+'"')&&(id===undefined||x.includes('data-id="'+id+'"'))&&(slot===undefined||x.includes('data-n="'+slot+'"')));
 assert.ok(tag,'rendered '+action+' '+id+' not found');assert.ok(!/\bdisabled\b/.test(tag),'button disabled');
 const dataset={};for(const m of tag.matchAll(/data-([\w-]+)="([^"]*)"/g))dataset[m[1]]=m[2];
 const el={tagName:'BUTTON',dataset,disabled:false};const dispatch=H.clicks.find(fn=>String(fn).includes('var fn = D.act[t.dataset.a]'));assert.ok(dispatch);
 dispatch({target:{closest:s=>s==='[data-a]'?el:null}});
}
function learned(H,c){const html=H.D.tabs.cmb.f(c,H.D.dv(c));const rows=[...html.matchAll(/<div class="sl learned-power215">[\s\S]*?<\/div>/g)].map(x=>x[0]);return rows.find(x=>x.includes('data-id="damageField"'))||'';}
function setup(H,id){let c=hero(H,id);c.pw=[{id:'damageField'}];c.xp=60;c.res.pp=25;return c;}
function open(H,c){tap(H,learned(H,c),'quickcast','damageField');return H.modals.at(-1)||'';}
function submit(H,modal,roll=8,slot=''){
 H.field('cp-roll',roll);H.field('cp-final','',true);H.field('cp-self','',true);tap(H,modal,'castapply','damageField',slot);
}
const H=boot(),D=H.D,c=setup(H,'field-owner');
let before=c.res.pp,modal=open(H,c);
check('learned-powers real button dispatch opens physical roll modal',modal.includes('id="cp-roll"')&&modal.includes('data-a="castapply"')&&modal.includes('id="cp-self"'));
check('opening has no charge/effect',c.res.pp===before&&!D.damageFieldLevel272(c));
tap(H,modal,'mclose');check('cancel through actual modal button does not spend',c.res.pp===before&&!D.damageFieldLevel272(c)&&H.modals.length===0);
modal=open(H,c);submit(H,modal,8);let ef=c.res.effects.find(e=>e.powerId==='damageField');
check('exactly one paid physical result and one raised field',c.res.pp===before-4&&c.res.effects.filter(e=>e.powerId==='damageField').length===1&&D.damageFieldLevel272(c)===8&&ef?.remain===3&&ef.maintain===1);
// A delayed second event for the just-closed modal finds no physical input.
tap(H,modal,'castapply','damageField','');check('closed modal cannot duplicate paid field',c.res.pp===before-4&&c.res.effects.filter(e=>e.powerId==='damageField').length===1);
check('local owned upkeep uses current revision once',D.maintenanceOwn270(c,ef)&&D.maintenanceExtendLocal270(c,ef.id,ef.maintenance270.rev)&&c.res.pp===before-5&&ef.remain===4);
D.save();const R=boot(H.store);check('saved sheet reloads',R.D.load());const restored=R.D.get(c.id);check('F5 keeps field, upkeep and debited PP',restored.res.pp===before-5&&R.D.damageFieldLevel272(restored)===8&&restored.res.effects.filter(e=>e.powerId==='damageField').length===1&&restored.res.effects.find(e=>e.powerId==='damageField').remain===4);
// Same ordinary quickcast target in quick list, legacy action, hand action.
const Z=boot(),ZD=Z.D,z=setup(Z,'other-paths');z.cmb.quickPowers=['damageField'];let html=ZD.tabs.cmb.f(z,ZD.dv(z));
let quick=html.slice(html.indexOf('Быстрое применение'),html.indexOf('Изученные силы'));tap(Z,quick,'quickcast','damageField');check('quick-list button opens same form',Z.modals.at(-1)?.includes('id="cp-roll"')&&z.res.pp===25);ZD.mc();
ZD.act.castpw('damageField');check('legacy cast action opens same form rather than just debiting',Z.modals.at(-1)?.includes('id="cp-roll"')&&z.res.pp===25);ZD.mc();
ZD.act.casthand('damageField',{dataset:{n:'hand1'}});check('hand entry opens existing physical form without debit',Z.modals.at(-1)?.includes('id="cp-roll"')&&Z.modals.at(-1)?.includes('data-n="hand1"')&&z.res.pp===25);ZD.mc();
ZD.act.buffcast('damageField');check('external/manual entry cannot create a free self field',!ZD.damageFieldLevel272(z)&&z.res.pp===25&&!Z.modals.at(-1)?.includes('data-a="buffapply"'));
// A full master NPC uses the same learned-power row, then the existing
// host-authoritative target form. Nothing is paid until that form confirms.
const N=boot(),ND=N.D,nc=setup(N,'full-npc'),room={id:'npc-b275',code:'NPC275X',name:'NPC',players:[],npcs:[],battleDamageMode:'auto',battleVisible:false};
ND.S.rooms.push(room);ND.partyInit(room);const fighter=ND.gmMake('NPC synthetic','','',true,nc.id);room.npcs.push({id:'npc-ref275',heroId:nc.id,fighter});nc.hostCampaign={roomId:room.id};
let nm=open(N,nc);check('full NPC learned button opens physical form',nm.includes('id="cp-roll"')&&nc.res.pp===25);submit(N,nm,8);
let targetModal=N.modals.at(-1);check('full NPC existing authoritative target form before payment',targetModal.includes('data-a="netpowerapply"')&&targetModal.includes('data-net-target="0"')&&nc.res.pp===25);
N.document.querySelectorAll=s=>s==='#power-targets252 [data-net-target]:checked'?[{dataset:{netTarget:'0'}}]:[];
tap(N,targetModal,'netpowerapply');const live=ND.get(nc.id);const field=room.battleDamageRequests.find(x=>x.powerId==='damageField');
check('full NPC paid cast creates one canonical field and one charge',live.res.pp===21&&ND.damageFieldLevel272(live)===8&&live.res.effects.filter(e=>e.powerId==='damageField').length===1&&field?.maintenance270?.phase==='active');
tap(N,targetModal,'netpowerapply');check('full NPC replay cannot double cast',live.res.pp===21&&live.res.effects.filter(e=>e.powerId==='damageField').length===1);
console.log(count+' local/UI-dispatch b275 field checks passed');
