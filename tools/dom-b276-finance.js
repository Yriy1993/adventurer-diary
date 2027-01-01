'use strict';
// b276 finance UI: actual app scripts, lazy ESM loading and ordinary DOM events; no Chromium/network.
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
window.SW_BUILD='278';load('cloud-connect.js');load('app6.js');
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
function finClick(action){const b=finance().querySelector('[data-fin276="'+action+'"]');assert(b,'missing finance button '+action);assert(!b.disabled,'disabled '+action);b.dispatchEvent(new Event('click',{bubbles:true}));}
function scenario(name){
  const sel=finance().querySelector('#finance-scenario276');
  for(const opt of sel.querySelectorAll('option'))opt.toggleAttribute('selected',opt.getAttribute('value')===name);
  sel.dispatchEvent(new Event('change',{bubbles:true}));
}
function ft(){return finance()?.textContent||'';}
(async()=>{
  click('netopen');click('nettab','tr:cloud');
  await waitFor(()=>has('#cloud-finance276 .fin276'));
  check('ordinary host entry loads finance inside existing Cloud',text().includes('Квоты и расходы')&&has('#cloud266-panel #cloud-finance276'));
  check('explicit demo banner and zero payable not unknown',ft().includes('Демо — не подключено к реальному аккаунту')&&ft().includes('0 ₽ · демо'));
  check('compact details collapsed by default',!finance().querySelector('details').hasAttribute('open'));
  finance().querySelector('details').setAttribute('open','');
  scenario('forecast');await waitFor(()=>ft().includes('Прогноз')&&ft().includes('Нет данных'));
  check('forecast only warning, not pause',ft().includes('Демо готово')&&!finance().querySelector('[data-fin276="pause"]').disabled);
  scenario('unavailable');await waitFor(()=>ft().includes('Данные отсутствуют или устарели'));
  check('unavailable displays no data, resume disabled',ft().includes('Нет данных')&&finance().querySelector('[data-fin276="resume"]').disabled);
  scenario('normal');await waitFor(()=>!finance().querySelector('[data-fin276="resume"]').disabled);
  check('fresh data do not auto resume',ft().includes('Данные отсутствуют или устарели'));
  finClick('resume');check('resume offers explicit confirm',has('.fin276-confirm [data-fin276="confirm"]'));
  finClick('cancel');check('cancel leaves paused',!has('.fin276-confirm')&&ft().includes('Данные отсутствуют или устарели'));
  finClick('resume');finClick('confirm');await waitFor(()=>ft().includes('возобновлено вручную'));
  check('confirmed fresh resume has no auto send',ft().includes('Очередь не отправлена'));
  const budget=finance().querySelector('#finance-budget276');budget.value='-5';finClick('budget');
  check('invalid budget rejected',ft().includes('Введите сумму от 2 до')&&finance().querySelector('#finance-budget276').value==='50');
  finance().querySelector('#finance-budget276').value='50,25';finClick('budget');check('valid demo budget updates',ft().includes('50,25 ₽ · демо'));
  finance().querySelector('#finance-reserve277').value='0,35';finClick('reserve');check('reserve saved',finance().querySelector('#finance-reserve277').value==='0.35');
  finance().querySelector('#finance-warn1277').value='65';finance().querySelector('#finance-warn2277').value='85';finClick('thresholds');check('thresholds saved',finance().querySelector('#finance-warn1277').value==='65');
  check('billing and operational clocks separate',ft().includes('Получено: SKU')&&ft().includes('Синтетическая исходная граница')&&ft().includes('Остатки квот не рассчитаны'));
  scenario('lost');await waitFor(()=>ft().includes('Неизвестен результат операции'));
  check('lost response blocks resume',finance().querySelector('[data-fin276="resume"]').disabled&&ft().includes('2 ожидают'));
  finClick('recover');await waitFor(()=>ft().includes('подтверждено 1'));
  check('bounded receipt-only recovery leaves unsent operation',ft().includes('Осталось в очереди 1')&&ft().includes('Ничего не отправлено'));
  finClick('resume');finClick('confirm');await waitFor(()=>ft().includes('возобновлено вручную'));
  check('confirmed resume leaves pending work',ft().includes('1 ожидают / 1 подтверждено'));
  click('cloudstart266');click('cloudissue266');const ticket=code();
  check('existing invitation and QR still present',/^SWCLOUD1:DEMO:/.test(ticket)&&has('#cloud266-panel .qrwrap svg'));
  click('nettab','guest');await waitFor(()=>has('#cloud-finance276 .fin276-player'));
  check('player sees only own status and queue',ft().includes('Моя демо-очередь: 1 ожидают, 0 подтверждено')&&
    !['finance-demo-account','Квоты и расходы','К оплате','50,25','₽','Прогноз','Грант'].some(x=>ft().includes(x))&&!finance().querySelector('[data-fin276]'));
  document.getElementById('cloud-code266').value=ticket;click('cloudpreview266');
  check('ordinary demo invitation preview still works',has('[data-a="cloudconfirm266"]'));
  click('nettab','host');await waitFor(()=>has('#cloud-finance276 .fin276'));
  check('role switch retains local settings and queue',ft().includes('50,25 ₽ · демо')&&ft().includes('1 ожидают / 1 подтверждено'));
  check('currency values not injected into actual app save or network',JSON.stringify(D.S)===before&&JSON.stringify([...storage])===persist&&network.length===0);
  check('demo persistence is separately namespaced',[...demoStorage.keys()].every(k=>k.startsWith('sw.fin277.demo.v1:')));
  click('mclose');check('closed modal cannot be reopened by async finance',!has('#cloud-finance276'));
  check('no fatal DOM actions',fatal.length===0);
  console.log(checks+' b277 finance DOM checks passed (no layout engine)');
})().catch(e=>{console.error(e);process.exitCode=1;});
