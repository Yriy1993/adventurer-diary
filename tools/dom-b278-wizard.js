'use strict';
// b278 wizard UI: actual app scripts, lazy ESM loading and ordinary DOM events; no Chromium/network.
// Run with linkedom available (NODE_PATH or npm install --no-save linkedom).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {parseHTML}=require('linkedom'),{webcrypto}=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const {document,Event}=parseHTML(read('index.html'));
const storage=new Map(),network=[],fatal=[],timers=new Map();let seq=0,now=Date.parse("2027-01-02T10:00:00Z");
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
const demoStorage=new Map();
const window={sessionStorage:{getItem:k=>demoStorage.get(k)??null,setItem:(k,v)=>demoStorage.set(k,v)},document,crypto:webcrypto,scrollTo(){},scrollY:0,innerWidth:390,addEventListener(){},location:{hash:'',pathname:'/index.html',origin:'https://fixture.invalid'},matchMedia:()=>({matches:false,addEventListener(){}})};
const navigator={mediaDevices:null,clipboard:{writeText:async()=>{}},userAgent:'DOM fixture'};
const ctx=vm.createContext({window,document,navigator,location:window.location,history:{replaceState(){}},Date:FakeDate,TextEncoder,TextDecoder,console,URL,Event,btoa,atob,
  setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),
  requestAnimationFrame:fn=>{const id=++seq;timers.set(id,{fn,ms:16});return id;},cancelAnimationFrame:id=>timers.delete(id),
  setInterval:()=>++seq,clearInterval(){},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  fetch:()=>{network.push('fetch');throw Error('forbidden network');},WebSocket:function(){network.push('WS');throw Error('forbidden network');}
});
function load(f){vm.runInContext(read(f),ctx,{filename:path.join(__dirname,'..',f),importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});}
for(const f of ['data1.js','data2.js','data3.js','data4.js','data5.js','app1.js','app2.js','app3.js','app4.js','app5.js'])load(f);
const D=window.SW;
D.fatal=e=>{fatal.push(String(e.stack||e));throw e;};
D.toast=()=>{};D.SND.play=()=>{};
// Seed a b265-compatible synthetic save before the new module exists. app1 schema is unchanged.
window.SW_BUILD='265';D.load();const c=D.norm(D.mk());c.id='synthetic-local-hero';c.name='Локальный герой';D.S.chars=[c];D.profileName();D.save();
window.SW_BUILD='279';load('cloud-connect.js');load('app6.js');
const net=D.net={state:{tab:'host',room:'',peers:{},invite:'',answer:'',useStun:false},onchange:[],onhello:[],supported:true,
 online:{state:{active:false,role:'',code:''},campaigns:()=>[],status:()=>'',fmt:x=>x,norm:x=>x.trim(),guestJoin:s=>{network.push(['online join',s]);return true;}},
 guestJoin:s=>{network.push(['local join',s]);return true;},hostAccept:s=>{network.push(['local accept',s]);return true;},closeAll:()=>{network.push('close all');}};
D.load();
assert.equal(D.get(c.id).name,'Локальный герой');
const before=JSON.stringify(D.S),persist=JSON.stringify([...storage]);
const a7=read('app7.js'),a=a7.indexOf('  /* ---------- клик ---------- */'),b=a7.indexOf('  /* ---------- ввод ---------- */',a);
assert(a>=0&&b>a);vm.runInContext('(function(){var D=window.SW;'+a7.slice(a,b)+'})();',ctx);
// Open the real list view; dispatch ordinary buttons from its rendered DOM.
const main=document.createElement('main');document.body.appendChild(main);
main.innerHTML=D.views.list();
let checks=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function click(action,id){const el=document.querySelector('[data-a="'+action+'"]'+(id?'[data-id="'+id+'"]':''));assert(el,'missing '+action+' '+id);el.dispatchEvent(new Event('click',{bubbles:true}));}
function has(q){return !!document.querySelector(q);}
function text(){return document.getElementById('md').textContent;}
function finance(){return document.getElementById('cloud-finance276');}
function code(){return document.getElementById('cloud-invite266').value;}
async function waitFor(fn){for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('DOM update timeout: '+text().slice(-300));}
function wizard(){return document.getElementById('cloud-wizard278');}
function wt(){return wizard()?.textContent||'';}
function wclick(a){const b=wizard().querySelector('[data-wiz278="'+a+'"]');assert(b,'missing '+a);assert(!b.disabled,'disabled '+a);b.dispatchEvent(new Event('click',{bubbles:true}));}
function state(){return JSON.parse(demoStorage.get('sw.provision278.demo.v1:settings'));}
(async()=>{
  click('netopen');click('nettab','tr:cloud');click('cloudsetup266');
  await waitFor(()=>has('#cloud-wizard278 .wiz278'));
  check('wizard inside existing GM Cloud, finance remains',has('#cloud266-panel #cloud-wizard278 .wiz278')&&has('#cloud-finance276'));
  check('provider step and unavailable alternative',wt().includes('Шаг 1 из 5')&&wt().includes('Cloudflare')&&wt().includes('Демонстрационный режим'));
  wclick('next');check('official browser access instructions, not login',has('#cloud-wizard278 a[href="https://console.yandex.cloud/"]')&&wt().includes('не даёт прав управления Cloud')&&!wizard().querySelector('input[type=password]'));
  wclick('next');check('region, budget, transparent preflight',wt().includes('ru-central1')&&wt().includes('50 ₽')&&wt().includes('не жёсткий предел'));
  wizard().querySelector('#wiz278-budget').value='55,25';wizard().querySelector('#wiz278-budget').dispatchEvent(new Event('change',{bubbles:true}));wclick('preflight');
  check('valid budget persists and preflight succeeds',state().budget===5525&&state().preflight==='pass');
  wclick('back');wclick('next');check('back/forward preserves values',wizard().querySelector('#wiz278-budget').value==='55.25');
  wclick('next');check('ten resource plan with unknown actual cost',wt().includes('десять синтетических')&&wt().includes('нет данных')&&wizard().querySelectorAll('li').length===10);
  wclick('approve');check('explicit confirmation, no creation',has('#cloud-wizard278 [data-wiz278="confirm"]')&&state().phase==='draft');
  wclick('reject');check('decline leaves draft',state().phase==='draft');
  wclick('approve');wclick('confirm');check('separate start required',state().phase==='approved'&&has('#cloud-wizard278 [data-wiz278="start"]'));
  wclick('start');check('partial snapshot no auto continue',state().phase==='partial'&&wt().includes('Частично выполнено'));
  wclick('offline');check('offline prevents forward button',!has('#cloud-wizard278 [data-wiz278="continue"]')&&!state().online);
  click('nettab','guest');await waitFor(()=>has('#cloud-finance276 .fin276-player'));check('guest has no wizard or private GM journal',!has('#cloud-wizard278')&&!text().includes('Сервисный аккаунт приложения'));
  click('nettab','host');await waitFor(()=>has('#cloud-wizard278 .wiz278'));check('remount preserved safe partial/offline',state().phase==='partial'&&!state().online);
  wclick('offline');wclick('continue');wclick('confirm');check('manual resume completes only demo',state().phase==='ready'&&wt().includes('Реальное подключение недоступно'));
  wclick('stop');wclick('confirm');check('stop closed marker not physical',state().phase==='stopped'&&wt().includes('закрыто'));
  wclick('resume');wclick('confirm');check('resume explicit',state().phase==='resumed');
  wclick('cleanup');check('cleanup separately confirmed',state().phase==='resumed'&&wt().includes('Личные сохранения останутся'));
  wclick('confirm');check('cleanup demo only',state().phase==='cleaned'&&wt().includes('Демо-ресурсы удалены'));
  // E-1: ordinary clicks on fault paths; no backend transport.
  const choose=(scenario)=>{const sel=wizard().querySelector('#wiz278-scenario');for(const opt of sel.querySelectorAll('option'))opt.toggleAttribute('selected',opt.getAttribute('value')===scenario);sel.dispatchEvent(new Event('change',{bubbles:true}));};
  const draft=()=>{wclick('new');wclick('next');wclick('next');};
  const plan=()=>{wclick('preflight');wclick('next');wclick('approve');wclick('confirm');wclick('start');};
  draft();choose('permission');wclick('preflight');check('permission failure no approved operation',state().preflight==='permission_missing'&&wizard().querySelector('[data-wiz278="next"]').disabled);
  choose('budget');wclick('preflight');check('budget failure no approved operation',state().preflight==='budget_exceeded');
  choose('stale');plan();check('expired scenario never creates resources',state().phase==='stale'&&wt().includes('истёк'));
  draft();choose('unknown');plan();check('unknown creation blocks continued writes',state().phase==='unknown'&&!has('#cloud-wizard278 [data-wiz278="continue"]'));
  wclick('cancel');check('unknown cancel preserves uncertain state',state().phase==='unknown');
  click('cloudsetup266');click('cloudsetup266');await waitFor(()=>has('#cloud-wizard278 .wiz278'));
  check('reopening unknown scenario does not run writes',state().phase==='unknown');
  wclick('recover');check('readback only recovers exact fixture',state().phase==='recovered'&&wt().includes('сверена'));
  wclick('cancel');check('cancel retains confirmed synthetic resource',state().phase==='cancelledRecovered');
  wclick('cleanup');wclick('confirm');check('only own confirmed partial rollback',state().phase==='rolledBackRecovered');
  draft();choose('cleanupUnknown');plan();wclick('continue');wclick('confirm');wclick('cleanup');wclick('confirm');
  check('unknown cleanup stops pending new approval',state().phase==='cleanupUnknown'&&!has('#cloud-wizard278 [data-wiz278="cleanup"]'));
  wclick('offline');check('offline cannot recover',!has('#cloud-wizard278 [data-wiz278="recover"]'));
  wclick('offline');wclick('recover');check('cleanup readback separate',state().phase==='cleanupRecovered');
  wclick('cleanup');wclick('reject');check('reject new cleanup approval leaves state',state().phase==='cleanupRecovered');
  wclick('cleanup');wclick('confirm');check('new consent after readback finishes cleanup',state().phase==='cleaned');
  draft();wclick('preflight');wclick('next');wclick('approve');wclick('confirm');
  click('cloudsetup266');click('cloudsetup266');await waitFor(()=>has('#cloud-wizard278 .wiz278'));
  check('remount discards unused approval and restores draft',state().phase==='draft'&&state().step===3);
  choose('foreign');plan();check('foreign collision blocks adoption/deletion',state().phase==='foreign'&&!has('#cloud-wizard278 [data-wiz278="cleanup"]')&&!has('#cloud-wizard278 [data-wiz278="continue"]'));
  click('cloudstart266');click('cloudissue266');const ticket=code();
  check('QR still present',/^SWCLOUD1:DEMO:/.test(ticket)&&has('#cloud266-panel .qrwrap svg'));
  click('nettab','guest');await waitFor(()=>has('#cloud-finance276 .fin276-player'));
  document.getElementById('cloud-code266').value=ticket;click('cloudpreview266');
  check('player QR preview unchanged',has('[data-a="cloudconfirm266"]')&&!has('#cloud-wizard278'));
  check('game save and real network unchanged',JSON.stringify(D.S)===before&&JSON.stringify([...storage])===persist&&network.length===0);
  check('local provisioning and financial namespaces separated',[...demoStorage.keys()].every(k=>k=== 'sw.provision278.demo.v1:settings'||k.startsWith('sw.fin277.demo.v1:')));
  click('mclose');check('closed modal cannot reopen asynchronously',!has('#cloud-wizard278'));check('no fatal DOM actions',fatal.length===0);
  console.log(checks+' b278 wizard DOM checks passed (no layout engine)');
})().catch(e=>{console.error(e);process.exitCode=1;});
