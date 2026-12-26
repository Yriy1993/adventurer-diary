'use strict';
// Test actual UI closure (no MQTT). Verify independent local read state and categories.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app6.js'),'utf8'),store=new Map();
let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
function boot(guestRows=[]){
 const a=src.indexOf('  var campaignPanelState='),b=src.indexOf('  function panelNav(',a);assert(a>=0&&b>a);
 const D={campaignKey:r=>JSON.stringify([r.roomId,r.masterDid])},ctx=vm.createContext({D,netOnlApi:()=>({notices:()=>guestRows}),document:{addEventListener(){}},window:{addEventListener(){}},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},setTimeout:()=>1,clearTimeout(){}});
 vm.runInContext(src.slice(a,b)+'\nD.counts=pendingCounts;D.stats=noticeStats;D.mark=markNoticeSeen;D.visible=visibleNotices;',ctx);return D;
}
const oldPending={id:'old-pending',at:1},incoming={id:'incoming',incoming:true,at:2,acked:1};
const host={id:'h',players:[{did:'P',online:true},{did:'Q',online:false}],battleDamageRequests:[{status:'pending'},{status:'applied'}],battleRound:{requests:['P']},party:{requests:[{status:'pending'},{status:'approved'}]},noticeOutbox:[oldPending,{id:'cancelled',cancelled:true,at:3},...Array.from({length:110},(_,i)=>({id:'sent'+i,acked:1,at:4+i}))],guestMessages:[incoming],resourceOutbox:[{result:''}]};
let D=boot();const c=D.counts('host',host);check('participant count includes offline, pending property and combat independent',c.members===2&&c.battle===2&&c.property===1);
let n=D.stats('host',host);check('accepted incoming is unread, outgoing pending separate, cancelled excluded',n.unread===1&&n.outgoing===1);
let rows=D.visible('host',host);check('older pending outgoing and unread incoming remain accessible outside 100 recent',rows.some(x=>x.id===oldPending.id)&&rows.some(x=>x.id===incoming.id));
D.mark('host',host,rows);check('read operation clears only incoming unread, not delivery',D.stats('host',host).unread===0&&D.stats('host',host).outgoing===1&&!oldPending.acked);
D=boot();check('read state survives F5',D.stats('host',host).unread===0);
const other={...host,id:'other'};check('same incoming id in other campaign remains unread',D.stats('host',other).unread===1);
host.noticeOutbox[0].acked=Date.now();check('ack updates outgoing only',D.stats('host',host).outgoing===0);
const g={code:'GUEST201',roomId:'x',masterDid:'GM',roster:[{did:'P'},{did:'Q',online:false}]},guestRows=[{id:'m',at:1},{id:'q',at:2,outgoing:true,acked:0},{id:'r',at:3,outgoing:true,acked:1,rejected:true}];
D=boot(guestRows);check('guest counts roster and separates inbound, outbound and rejected',D.counts('guest',g).members===2&&D.stats('guest',g).unread===1&&D.stats('guest',g).outgoing===1);
check('guest uses exact advertised total even with truncated roster and labels legacy lower bound',D.counts('guest',{...g,rosterPartial:true,rosterCount:31}).members===31&&D.counts('guest',{...g,rosterPartial:true}).members==='≥2');
D.mark('guest',g,guestRows);check('guest history read does not acknowledge packet',D.stats('guest',g).unread===0&&guestRows[1].acked===0);
check('same invite code with different master does not inherit read state',D.stats('guest',{...g,masterDid:'newGM'}).unread===1);
console.log(count+' b201 counter and notice checks passed');
