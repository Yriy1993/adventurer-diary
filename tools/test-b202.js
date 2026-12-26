'use strict';
// b202: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'193',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn(){},log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.mc=()=>{};D.mh=(t,b,f)=>[t,b,f].join('');D.modal=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
 // Load live calculation helpers used by party.js, with actual b190 catalogue.
 new Function('D',slice('  function unitW(it)', '  /* R12b: вещь лежит внутри')+slice('  D.carUsed = function','  /* R75-W2: причина')+slice('  function gravWeight','  /* подпись переноски')+slice('  D.netGearRows=function','  D.netGearTakeWhy=')+'D.sizeName=function(s){return s;};')(D);
 new Function('D',slice('  D.contFilter = function','  /* R69-W6: надетые контейнеры'))(D); D.GRAV_CAPS={m:10,l:6,xl:2};D.ZONES=[];D.findContainersFor=()=>[]; // explicit test adapter for profiles without equipped slot/container UI
 D.net={state:{room:'room1'},online:{state:{active:true,role,code:roomInfo.code,masterDid:'GM',sid:1},campaigns:()=>[roomInfo],selfDid:()=>did,partyConnected:()=>online,partySend(to,m){sends.push([to,clone(m)]);return Promise.resolve(true);},heroChanged(){}}};
 D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}
const H=profile(),D=H.D,c=D.norm(D.mk());c.id='b202-unit';c.locked=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';
const g=(uid,id,qty=1,extra={})=>({uid,id,qty,slot:'',car:'',...extra}),eq=(a,b)=>Math.abs(a-b)<1e-8;
let item=g('s','dagger',3,{ov:{w:7}});
check('individual effective weight shared with itemOf and stack total',D.itemOf(c,item).w===7&&D.itemOwnWeight(c,item)===21);
item.ov.w=0;check('zero override is not replaced with catalogue fallback',D.itemOwnWeight(c,item)===0);
item.ov.w='1.25';check('legacy numeric-string override and fractions',eq(D.itemOwnWeight(c,item),3.75));
item.ov.w=-5;check('invalid negative override falls back safely',eq(D.itemOwnWeight(c,item),1.5));
delete item.ov;delete item.qty;check('missing old quantity defaults to one',D.itemOwnWeight(c,item)===0.5);
check('missing catalogue definition contributes zero',D.itemOwnWeight(c,g('x','unknown'))===0);
let ammo=g('a','arrows',2,{left:5,ov:{w:4}});check('partial charges use effective pack weight',D.itemOwnWeight(c,ammo)===2);
let base=D.gd('arrows'),cap=base.uses;delete ammo.left;check('legacy ammo without charge count computes total quantity',eq(D.itemOwnWeight(c,ammo),8));
let grav=g('grav','gravPack'),nested=g('c','dagger',1,{car:'grav',ov:{w:7},contents:[g('i','dagger',2,{ov:{w:2}})]});
c.ge=[grav,nested];D.S.rules.setting.carryRules=false;D.S.rules.gravKg=11;
check('grav weight includes inline children and exact limit',eq(D.gravUsedKg(c,grav.uid),11)&&!!D.gravWhy(c,grav.uid,{id:'dagger'},1));
check('same UID represented twice in damaged input is counted once, not deleted',eq(D.itemWeight(c,nested),11)&&c.ge.length===2);
let dup=nested.contents[0];c.ge.push({...dup,car:'c'});check('mixed inline and flat link counted once',eq(D.itemWeight(c,nested),11)&&c.ge.length===3);
let pack=g('pack','backpack',1,{slot:'worn'});c.ge=[pack];D.S.rules.setting.carryRules=true;
check('carrier rejects direct self reference',!!D.carWhy(c,pack,D.gd(pack.id),1,pack));
let a=g('a','trunk',1,{car:'pack'}),b=g('b','backpack',1,{car:'a',slot:'worn'});c.ge=[pack,a,b];check('carrier rejects descendant link',!!D.carWhy(c,b,D.gd(pack.id),1,pack));
pack.car='a';let loaded=D.norm(c);check('old flat cycle cut with all identities',loaded.ge.length===3&&loaded.ge.map(x=>x.uid).join(',')==='pack,a,b'&&(!loaded.ge[0].car||!loaded.ge[1].car));
c.ground=[g('ground','trunk',1,{landedAt:Date.now(),contents:[g('child','dagger',2,{ov:{w:7}})],capacity:3,ov:{w:10}})];
D.save();D.load();let restored=D.S.chars.find(x=>x.id===c.id);check('recent ground root and exact customized child survive actual save/load',restored.ground[0].contents[0].uid==='child'&&restored.ground[0].contents[0].ov.w===7&&restored.ground[0].capacity===3);
const r={id:'room1',name:'Кампания',players:[],rulesData:{rules:clone(D.S.rules),states:{},sig:D.rulesSig()}};r.rulesData.rules.setting.carryRules=false;D.S.rooms=[r];D.partyInit(r);
let st=r.party.storages[0],bundle=D.partyTest.makeBundle('dagger',2);bundle.root.ov={w:7};check('shared storage accepts 14kg and rejects 21kg',D.partyTest.fits(r,r.party,st,bundle)&&!D.partyTest.fits(r,r.party,st,{...bundle,root:{...bundle.root,qty:3}}));
check('personal cargo and shared storage use identical effective bundle weight',eq(D.vehicleCargoUsed(c,{items:[{id:'dagger',qty:2,bundle}]}),14));
let childBundle=D.partyTest.makeBundle('dagger',1);childBundle.root.ov={w:7};let rootBundle=D.partyTest.makeBundle('trunk',1);rootBundle.flat=[{...childBundle.root,car:rootBundle.root.uid}];rootBundle.defs=rootBundle.defs.concat(childBundle.defs);
check('nested portable bundle retains exact effective total',D.partyTest.validBundle(rootBundle)&&eq(D.vehicleCargoUsed(c,{items:[{id:'trunk',qty:1,bundle:rootBundle}]}),15));
let invalid=clone(rootBundle);invalid.flat[0].car=invalid.flat[0].uid;check('shared bundle rejects self-cycle atomically',!D.partyTest.validBundle(invalid));
let serial=0,R=()=>D.S.rooms[0],hostcmd=cmd=>D.partyTest.hostCommand(R(),'@master',{id:'op202-'+(++serial),...cmd});
check('shared actual addition accepts overridden weight',hostcmd({type:'add',kind:'item',qty:2,bundle}).ok&&D.partyTest.view(R(),'@master',[],0).storages[0].used.kg===14);
let more=D.partyTest.makeBundle('dagger',1);more.root.ov={w:7};let snapshot=JSON.stringify(R().party.storages);
check('overridden weight refusal leaves shared store unchanged',!hostcmd({type:'add',kind:'item',qty:1,bundle:more}).ok&&JSON.stringify(R().party.storages)===snapshot);
let srcHero=D.norm(D.mk());srcHero.ge=[g('root','trunk',1,{contents:[g('inline','dagger',1,{ov:{w:5}})]}),g('flat','dagger',2,{car:'root',ov:{w:7}})];
let extracted=D.partyTest.extract(srcHero,'root',1);check('portable transfer detaches complete tree without leaving duplicates',!!extracted.bundle&&srcHero.ge.length===0&&extracted.bundle.root.contents[0].uid==='inline'&&extracted.bundle.flat[0].uid==='flat');
let destHero=D.norm(D.mk());D.S.rules.setting.carryRules=false;check('receiving tree retains all quantities and individual weights',D.partyTest.place(destHero,extracted.bundle)&&destHero.ge.length===2&&destHero.ge[0].contents[0].ov.w===5&&destHero.ge[1].ov.w===7&&destHero.ge[1].qty===2&&eq(D.itemWeight(destHero,destHero.ge[0]),27));
let old=g('old','dagger','3',{ov:{w:'2'}});check('legacy string quantity and override preserve exact weight',D.itemOwnWeight(c,old)===6);
let rules=clone(D.S.rules);rules.setting.carryRules=true;rules.pockets=12;rules.carrierOv.backpack={capM:1,capL:2,capO:0};let networkHero=D.norm(D.mk());networkHero.campaign={key:'campaign',data:{rules,states:{},sig:'test'},rev:1};networkHero.ge=[g('p','backpack',1,{slot:'worn'}),g('q','shortSword',1,{car:'p'})];
check('explicit campaign capacity and pockets independent of local table',D.pocketCount(networkHero)===12&&D.rigLimits(networkHero).capM===1&&D.sizeFits(networkHero,D.gd('shortSword'),1,'',null,true)===0&&!!D.carWhy(networkHero,networkHero.ge[0],D.gd('shortSword'),1,null));
console.log(checks+' b202 fundamental calculation checks passed');
