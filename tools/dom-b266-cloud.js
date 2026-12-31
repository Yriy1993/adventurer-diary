'use strict';
// Real app modules + actual click dispatcher + parsed DOM, no Chromium/network.
// Run with linkedom available (NODE_PATH or npm install --no-save linkedom).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {parseHTML}=require('linkedom'),{webcrypto}=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const {document,Event}=parseHTML(read('index.html'));
const storage=new Map(),network=[],fatal=[],timers=new Map();let seq=0,now=1_000_000;
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
const window={document,crypto:webcrypto,scrollTo(){},scrollY:0,innerWidth:390,addEventListener(){},location:{hash:'',pathname:'/index.html',origin:'https://fixture.invalid'},matchMedia:()=>({matches:false,addEventListener(){}})};
const navigator={mediaDevices:null,clipboard:{writeText:async()=>{}},userAgent:'DOM fixture'};
const ctx=vm.createContext({window,document,navigator,location:window.location,history:{replaceState(){}},Date:FakeDate,TextEncoder,TextDecoder,console,URL,Event,btoa,atob,
  setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),
  requestAnimationFrame:fn=>{const id=++seq;timers.set(id,{fn,ms:16});return id;},cancelAnimationFrame:id=>timers.delete(id),
  setInterval:()=>++seq,clearInterval(){},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  fetch:()=>{network.push('fetch');throw Error('forbidden network');},WebSocket:function(){network.push('WS');throw Error('forbidden network');}
});
function load(f){vm.runInContext(read(f),ctx,{filename:f});}
for(const f of ['data1.js','data2.js','data3.js','data4.js','data5.js','app1.js','app2.js','app3.js','app4.js','app5.js'])load(f);
const D=window.SW;
D.fatal=e=>{fatal.push(String(e.stack||e));throw e;};
D.toast=()=>{};D.SND.play=()=>{};
// Seed a b265-compatible synthetic save before the new module exists. app1 schema is unchanged.
window.SW_BUILD='265';D.load();const c=D.norm(D.mk());c.id='synthetic-local-hero';c.name='Локальный герой';D.S.chars=[c];D.profileName();D.save();
window.SW_BUILD=process.env.BROWSER_BUILD||'267';load('cloud-connect.js');load('app6.js');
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
function code(){return document.getElementById('cloud-invite266').value;}
const jsQR=require('../jsQR.min.js');
function qrFrame(){
  const svg=document.querySelector('#cloud266-panel .qrwrap svg'),n=+svg.getAttribute('viewBox').split(' ')[2],scale=8,w=n*scale,data=new Uint8ClampedArray(w*w*4).fill(255);
  for(const a of svg.querySelector('path').getAttribute('d').matchAll(/M(\d+) (\d+)h1v1h-1z/g)){
    for(let i=0;i<scale;i++)for(let j=0;j<scale;j++){const pos=((+a[2]*scale+i)*w+(+a[1]*scale+j))*4;data[pos]=8;data[pos+1]=25;data[pos+2]=26;}
  }
  return {data,width:w,height:w};
}
function input(s){document.getElementById('cloud-code266').value=s;}
function tick(ms){for(const [id,t] of Array.from(timers))if(t.ms===ms){timers.delete(id);t.fn();}}
click('netopen');click('nettab','tr:cloud');
check('ordinary network entry opens Cloud host without real connected',has('#cloud266-panel')&&text().includes('Облако пока не настроено')&&!text().includes('Демо: Подключено')&&!has('[data-a="cloudissue266"]'));
click('cloudprovider266','cloudflare');check('Cloudflare explicitly future',text().includes('Cloudflare пока недоступен'));
click('cloudprovider266','yandex');click('cloudsetup266');
check('official browser console link, setup not a fake login',has('a[href="https://console.yandex.cloud/"][rel="noopener noreferrer"]')&&text().includes('не даёт прав управления Cloud'));
click('cloudstart266');click('cloudissue266');let ticket=code();
check('real QR SVG and demo code only after local start',/^SWCLOUD1:DEMO:[0-9a-f]{24}$/.test(ticket)&&has('#cloud266-panel .qrwrap svg'));
let frame=qrFrame();check('existing QR encoder and jsQR decoder round-trip exact cloud code',jsQR(frame.data,frame.width,frame.height).data===ticket);
click('nettab','guest');check('player entry no provider account, code fields',has('#cloud-code266')&&text().includes('игроку не нужен')&&!has('[data-a="netonlinejoin"]'));
input('https://example.invalid');click('cloudpreview266');check('URL rejected, no network',text().includes('Неверный формат')&&!has('[data-a="cloudconfirm266"]'));
input(ticket);click('cloudpreview266');check('preview campaign/expiry and confirmation',text().includes('Учебная кампания')&&text().includes('Действует до')&&has('[data-a="cloudconfirm266"]'));
click('cloudconfirm266');check('pending before accepting',text().includes('Ожидание подтверждения'));
click('cloudcancel266');tick(300);check('cancellation prevents delayed consume',has('#cloud-code266')&&!text().includes('Демо: Подключено'));
input(ticket);click('cloudpreview266');click('cloudconfirm266');tick(300);
check('confirmed demo visible, no real network role changed',text().includes('Демо: Подключено')&&net.state.role===undefined&&!net.online.state.active);
click('nettab','host');click('cloudoffline266');click('nettab','guest');
check('mock loss visible',text().includes('Демо: Нет связи')&&has('[data-a="cloudresume266"]'));
click('cloudresume266');check('retry cannot fake online while unavailable',text().includes('Демо: Нет связи'));
click('nettab','host');click('cloudoffline266');click('nettab','guest');
check('restore mock connectivity',text().includes('Демо: Подключено'));
click('cloudleave266');input(ticket);click('cloudpreview266');check('redeemed code cannot be replayed',text().includes('Код уже использован'));
click('nettab','host');click('cloudissue266');ticket=code();click('cloudrevoke266');click('nettab','guest');input(ticket);click('cloudpreview266');check('revoked unredeemed code rejected',text().includes('Приглашение отозвано'));
click('nettab','host');click('cloudissue266');ticket=code();now+=120000;click('nettab','guest');input(ticket);click('cloudpreview266');check('expired code rejected',text().includes('Срок приглашения истёк'));
click('nettab','host');click('cloudissue266');ticket=code();frame=qrFrame();
// Reuse actual scanTick with an injected camera frame/decoder (not physical camera).
let scanData='SWNET1:O:untrusted',stops=0;
const createElement=document.createElement.bind(document);
document.createElement=function(tag,...args){const el=createElement(tag,...args);if(tag==='canvas')el.getContext=()=>({drawImage(){},getImageData(){return {data:new Uint8ClampedArray(128)};}});return el;};
window.jsQR=()=>({data:scanData});
navigator.mediaDevices={getUserMedia(){
  const v=document.getElementById('qr-video');
  for(const [k,val] of Object.entries({readyState:2,videoWidth:32,videoHeight:32,play:()=>({catch(){}}),pause(){}}))Object.defineProperty(v,k,{value:val,configurable:true});
  return {then(ok){ok({getTracks:()=>[{stop(){stops++;}}]});}};
}};
click('nettab','guest');click('netscan','cloud');
check('cloud camera scanner rejects legacy network code without applying it',text().includes('Неверный формат')&&network.length===0&&stops===1);
window.jsQR=()=>jsQR(frame.data,frame.width,frame.height);click('netscan','cloud');check('shared scanner decoded invite -> preview, stream stopped',has('[data-a="cloudconfirm266"]')&&text().includes('Учебная кампания')&&stops===2);
click('cloudcancel266');
// Shared QR dispatcher: code must open same player preview without old import/connection.
assert.equal(D.qrApply(ticket),'cloud-preview');check('general QR cloud code routes to same preview',has('[data-a="cloudconfirm266"]')&&text().includes('Учебная кампания'));
click('cloudconfirm266');click('mclose');tick(300);click('netopen');check('close cancels asynchronous confirmation',!text().includes('Демо: Подключено'));
click('nettab','rooms');check('cloud rooms clearly not real',text().includes('Облачных кампаний пока нет')&&!has('[data-a="netroomcreate"]'));
check('cloud-only flows preserved persistent local data',JSON.stringify(D.S)===before&&JSON.stringify([...storage])===persist);
click('nettab','guest');click('nettab','tr:online');check('old online guest join still exposed',has('[data-a="netonlinejoin"]'));
click('nettab','tr:local');check('old local guest join still exposed',has('[data-a="netjoin"]')&&has('#net-in'));
document.getElementById('net-in').value='SWNET1:O:synthetic';click('netjoin');
check('local join dispatch unchanged (mock transport only)',JSON.stringify(network)==='[["local join","SWNET1:O:synthetic"]]');
check('no changes to local hero, rules, campaigns or persisted state',JSON.stringify(D.S)===before&&JSON.stringify([...storage])===persist);
D.load();check('local character remains after persisted reload',D.get(c.id).name==='Локальный герой');
D.render=()=>{};D.qrShare(c.id);const legacy=document.querySelector('#md textarea').value;
check('legacy QR export still emits original #p URL',legacy.startsWith('https://fixture.invalid/index.html#p='));
D.qrApply(legacy);check('legacy QR import updates synthetic local character rather than cloud',D.get(c.id).name==='Локальный герой'&&!has('#cloud266-panel'));
D.qrApply('SWNET1:O:legacy');check('legacy QR network route unchanged',JSON.stringify(network.at(-1))==='["local join","SWNET1:O:legacy"]');
D.netModal();click('nettab','tr:online');D.netRefresh=()=>{};document.getElementById('net-code').value='TEST1234';click('netonlinejoin');check('old MQTT online join calls only simulated transport',JSON.stringify(network.at(-1))==='["online join","TEST1234"]');
Object.assign(net.online.state,{active:true,role:'guest',code:'TEST1234'});const calls=network.length;click('nettab','tr:cloud');click('nettab','host');click('cloudstop266');check('demo disconnect does not disconnect active independent MQTT state',net.online.state.active&&net.online.state.role==='guest'&&net.online.state.code==='TEST1234'&&network.length===calls);
check('no fatal DOM actions',fatal.length===0);
console.log(checks+' b266 DOM checks passed (layout engine and physical camera unavailable)');
