'use strict';
// Actual panel-state and pending-count closures, without a DOM or live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app6.js'),'utf8'),store=new Map();let count=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
function boot(){
 const a=src.indexOf('  var campaignPanelState='),b=src.indexOf('  function panelNav(',a);assert(a>=0&&b>a);
 const D={campaignKey:r=>JSON.stringify([r.roomId,r.masterDid])},ctx=vm.createContext({D,document:{addEventListener(){}},window:{addEventListener(){}},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},setTimeout:()=>1,clearTimeout(){}});
 vm.runInContext(src.slice(a,b)+'\nD.key=panelKey;D.pick=panelChoice;D.set=setPanelSection;D.state=panelState;D.save=savePanel;D.pending=pendingCounts;',ctx);return D;
}
let D=boot(),r={id:'a',name:'Одинаково'},a=D.key('host',r),b=D.key('guest',{roomId:'a',masterDid:'GM',name:r.name,code:'GUEST001'}),c=D.key('host',{id:'b',name:r.name});
check('scope separates master and guest and same names',a!==b&&a!==c);
check('default members and valid chosen section',D.pick(a)==='members'&&D.set(a,'rules')&&D.pick(a)==='rules');
check('guest cannot select master shop section',!D.set(b,'shop')&&D.pick(b)==='members');
D.set(b,'chronicle');D.state(a).scroll.rules=180;D.state(a).nav=65;D.save();D=boot();
check('F5 restores independent section, scroll and nav',D.pick(a)==='rules'&&D.pick(b)==='chronicle'&&D.pick(c)==='members'&&D.state(a).scroll.rules===180&&D.state(a).nav===65);
check('invalid existing section falls back without rewriting others',(D.state(c).section='unknown',D.pick(c)==='members'&&D.pick(a)==='rules'));
check('pending counts ignore approved/rejected and count all participants',JSON.stringify(D.pending('host',{players:[{did:'offline'},{did:'online'}],party:{requests:[{status:'pending'},{status:'rejected'}]},battleDamageRequests:[{status:'pending'},{status:'applied'}],noticeOutbox:[{acked:false},{acked:true},{cancelled:true}]}))===JSON.stringify({members:2,battle:1,property:1}));
console.log(count+' b198 panel state checks passed');
