'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function boot(store=new Map(),fault={},records=false){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'279'};
  const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
  const ctx=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fault.before===k){delete fault.before;throw Error("injected before write");}store.set(k,v);if(fault.after===k){delete fault.after;throw Error("injected lost response after write");}}},console:{warn(){},log(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,location:window.location,navigator:{onLine:false},crypto:require('crypto').webcrypto,URL,URLSearchParams});
  window.window=window;window.document=document;
  for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','campaign-public.js','net.js','party.js','generators.js']){let code=fs.readFileSync(path.join(root,f),'utf8');if(records&&f==='app6.js')code=code.replace('  function netRulesEnsure(room) {','  D.__recordsCapture=netRulesCapture;\n  function netRulesEnsure(room) {');if(records&&f==='net.js')code=code.replace('  function onlCampaignForget(code) {','  SW.__recordsCache=function(r){onlCampaigns=[r];return onlCampaignSave();};SW.__recordsList=onlCampaignList;\n  function onlCampaignForget(code) {');vm.runInContext(code,ctx,{filename:f});}
  const D=window.SW;
  D.toast=(...a)=>messages.push(a[0]);D.render=()=>{};D.SND={play(){}};D.modal=s=>modals.push(s);D.mc=()=>{};
  const field=(id,v,checked=false)=>fields[id]={value:String(v),checked};
  return {D,store,fields,field,messages,modals,document};
}


const clone=x=>JSON.parse(JSON.stringify(x));
function setupGM(ids,actors,money=40,records=false){
 const H=boot(new Map(),{},records),D=H.D;D.S.chars=[];D.S.gm.combat=[];
 const room={id:ids.master.campaignId,code:'fixture-07b-code',name:'Синтетическая казна',players:actors.map(a=>({did:a.did,heroId:a.heroId,heroName:a.heroId,build:279,heroRights:{gear:true}})),npcs:[],battleVisible:false,rulesRev:1,rulesData:clone({rules:D.S.rules,states:D.S.states,sig:D.rulesSig()}),publicRev:0,publicData:{notes:'',chronicle:[]}};
 D.S.rooms=[room];D.partyInit(room);room.party.money=money;D.save();return H;
}
function setupPlayer(ids,actor,GM,records=false){
 const H=boot(new Map(),{},records),D=H.D,c=D.norm(D.mk());c.id=actor.heroId;c.name=c.id;c.notes='PRIVATE-'+c.id;c.rulesSig=D.rulesSig();c.money=20;c.locked=true;D.S.chars=[c];
 const r={code:'fixture-07b-code',roomId:ids.master.campaignId,masterDid:'fixture-07b-gm',name:'Синтетическая казна',masterBuild:279,rulesData:clone(GM.D.S.rooms[0].rulesData),rulesRev:1,rulesHave:1};
 if(!D.bindCampaignHero(c,r))throw Error('binding failed');D.save();
 return {H,r};
}
function guestTransport(H,r,a){
 const D=H.D;D.net.online={state:{active:true,role:'guest',code:r.code,masterDid:r.masterDid,sid:1},campaigns:()=>[r],selfDid:()=>a.did,partyConnected:()=>true,partySend(){return Promise.resolve(true)},heroChanged(){},battleView(){return null},battleReactionView(){return null}};
}
module.exports={boot,setupGM,setupPlayer,guestTransport,clone};
