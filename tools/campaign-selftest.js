const vm=require('node:vm'), fs=require('node:fs'), strictAssert=require('node:assert/strict');
let checks=0;const assert=Object.assign((...args)=>{strictAssert(...args);checks++;},{equal:(...args)=>{strictAssert.equal(...args);checks++;}});
// Isolated regression test: actual application handlers, fake MQTT transport, DOM and storage.
// Run: node tools/campaign-selftest.js (no dependencies; no network or browser).
const app=fs.readFileSync(__dirname+'/../app6.js','utf8');
const net=fs.readFileSync(__dirname+'/../net.js','utf8').replace('  /* R81-W2: восстановление активной онлайн-сессии при запуске', `  onlOpenEs = function () {};
  onlSendOne = function (t,to,pl) { window.sent.push(Object.assign({t,to}, pl)); return Promise.resolve(true); };
  window.test = { guest: onlGuestMsg, host: onlHostMsg, presence: onlPresPeer };
  /* R81-W2: восстановление активной онлайн-сессии при запуске`);
function profile(storage={}, rooms=[]) {
  const elements={}, ctx={sent:[], html:'', logs:[], crypto:require('node:crypto').webcrypto, 
    TextEncoder,TextDecoder,WebSocket:function(){}, console,
    setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},
    localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]},
    document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:k=>elements[k]||null,addEventListener(){}},
    SW:{act:{},views:{},S:{rooms}, cp:x=>JSON.parse(JSON.stringify(x)), save(){},toast(...a){ctx.logs.push(a)},profileName(){return 'Юра'},profileDisplayName:r=>r==='host'?'Мастер Юра':'Алексей',
      esc:s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),
      ic:()=>'', inp:(id,value)=>'<input id="'+id+'" value="'+ctx.SW.esc(value)+'">', mh:(t,b,f)=>b+f,modal:s=>ctx.html=s,confirmBox:(a,b,fn)=>fn(), val:k=>elements[k]?.value||''}
  };ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../app1.js','utf8'),ctx);ctx.SW.S.rooms=rooms;vm.runInContext(app,ctx);vm.runInContext(net,ctx);return {ctx,storage,elements,D:ctx.SW,A:ctx.SW.act,api:ctx.SW.net.online,st:ctx.SW.net.state};
}
const count=(p)=>p.api.campaigns().length;
const room={id:'roomA',name:'Путь <севера>',code:'ABCD2345',players:[]};
let h=profile({},[room]), g=profile();
h.A.netroomopen(room.id);assert.equal(h.api.state.role,'host');
g.elements['net-code']={value:room.code};g.A.netonlinejoin();assert.equal(count(g),0);
h.ctx.test.host({from:'guest1',t:'join',name:'Алексей'});
const w=h.ctx.sent.find(m=>m.t==='welcome');assert(w);assert.equal(JSON.parse(w.text).name,room.name);
g.ctx.test.guest({...w,from:'host1'});assert.equal(count(g),1);assert.equal(g.api.campaigns()[0].name,room.name);assert.equal(g.api.campaigns()[0].roomId,room.id);
g.ctx.test.guest({...w,from:'host1'});assert.equal(count(g),1);
g.A.netcampaignlist();assert(g.ctx.html.includes('Путь &lt;севера&gt;'));assert(g.ctx.html.includes('data-a="campaignGuestOpen"'));assert.equal(g.api.state.active,true);
g.A.nettab('tr:cloud');assert(g.ctx.html.includes('cloud266-panel')&&!g.ctx.html.includes('Путь &lt;севера&gt;'));assert(!g.ctx.html.includes('data-a="netcampaignjoin"'));assert.equal(count(g),1);assert.equal(g.api.state.active,true);
g.A.nettab('tr:local');assert(g.ctx.html.includes('Путь &lt;севера&gt;'));
g.A.nettab('tr:online');g.A.netcampaignjoin(room.code);assert.equal(g.api.state.active,true);
room.name='Новое имя';h.ctx.test.presence('pr',h.api.state.sid);
const pres=h.ctx.sent.filter(m=>m.t==='presence').at(-1);assert(pres);
g.ctx.test.guest({...pres,from:'host1'});assert.equal(g.api.campaigns()[0].name,'Новое имя');
g.A.netoff();assert.equal(g.api.state.active,false);assert.equal(count(g),1);assert.equal(g.api.sessionRead(),null);
g=profile(g.storage);assert.equal(count(g),1);assert.equal(g.api.state.active,false);
g.A.netcampaignlist();assert(g.ctx.html.includes('Новое имя'));g.A.netcampaignjoin(room.code);assert.equal(g.api.state.code,room.code);assert.equal(g.api.state.active,true);
g=profile(g.storage);assert.equal(g.api.state.active,true);assert.equal(count(g),1);
g.ctx.test.guest({...w,from:'host1'});g.ctx.test.guest({t:'kick',from:'notmaster'});assert.equal(count(g),1);assert(g.api.state.active);
g.ctx.test.guest({t:'kick',from:'host1'});assert.equal(count(g),0);assert.equal(g.api.state.active,false);assert.equal(g.api.sessionRead(),null);
g=profile(g.storage);assert.equal(count(g),0);assert.equal(g.api.state.active,false);
g.api.guestJoin('BCDE3456');g.ctx.test.guest({t:'welcome',from:'oldmaster',name:'Старый мастер'});assert.equal(count(g),1);assert.equal(g.api.campaigns()[0].name,'Кампания');
g.A.netcampaignforget('BCDE3456');assert.equal(count(g),1);
g.A.netoff();g.A.netcampaignforget('BCDE3456');assert.equal(count(g),0);
g.api.guestJoin('CDEF4567');g.ctx.test.guest({t:'welcome',from:'host2',name:'Мастер'});g.A.netoff();
g.api.guestJoin('DEFG5678');g.ctx.test.guest({t:'welcome',from:'host3',name:'Мастер'});g.A.netoff();assert.equal(count(g),2);
let mixed=profile(g.storage,[room]);mixed.A.netcampaignlist();assert(mixed.ctx.html.includes('Новое имя'));assert(mixed.ctx.html.includes('data-a="netroomopen"'));assert(mixed.ctx.html.includes('data-a="campaignGuestOpen"'));
mixed.A.netcampaignjoin('CDEF4567');mixed.A.netroomopen(room.id);assert.equal(mixed.api.state.role,'guest');mixed.A.netoff();mixed.A.netroomopen(room.id);assert.equal(mixed.api.state.role,'host');
mixed.A.netcampaignlist();assert.equal(mixed.api.state.role,'host');mixed.A.netcampaignjoin('DEFG5678');assert.equal(mixed.api.state.role,'host');mixed.A.netroomopen(room.id);assert.equal(mixed.api.state.active,true);
const bad=profile({'sw.net.campaigns.v1':'[{ "code": "bad" },null,{"code":"ABCD2345","name":"ok"},{"code":"ABCD2345"}]'});assert.equal(count(bad),1);
console.log(checks+' campaign selftest checks passed: membership, metadata, deduplication, 3 tabs, offline/restart, kick, legacy, forget, two campaigns, role lock, corrupt storage');
