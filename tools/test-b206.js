'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const s=fs.readFileSync(path.join(__dirname,'../app7.js'),'utf8'),D={S:{chars:[]},cp:x=>JSON.parse(JSON.stringify(x)),rulesFor:c=>c.rules,pocketCount:c=>c.rules.pockets,itemOf:(c,g)=>defs[g.id],gd:id=>defs[id],hasInventoryChildren:(c,g)=>!!(g.contents||[]).length,stackReferenced:()=>false};
const defs={battery:{id:'battery',c:'ammo',sz:'xs'},small:{id:'small',c:'misc',sz:'s'},medium:{id:'medium',c:'misc',sz:'m'},pants:{id:'pants',c:'rig',sz:'m',zoneCaps:{pocket:4}}};
let seq=0;D.splitStackRecord=(c,g,q)=>{let x=D.cp(g);x.uid='split'+(++seq);x.qty=q;if(g.left!=null){x.left=Math.round(g.left*q/g.qty);g.left-=x.left;}if(g.cap!=null){x.cap=Math.round(g.cap*q/g.qty);g.cap-=x.cap;}g.qty-=q;return x;};
new Function('D',s.slice(s.indexOf('  // b206: physical pocket'),s.indexOf('  D.validSlots = function',s.indexOf('  // b206: physical pocket'))))(D);
let n=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);n++;}
function hero(){return {ge:[],rules:{pockets:6,sp:{carryRules:{}},setting:{carryRules:true}},cmb:{}};}
function row(id,q=1,left=null,pocket=null){return {uid:'u'+(++seq),id,qty:q,slot:'pocket',left,cap:left,pocketId:pocket};}
let c=hero(),id='base-0';check('six physical pockets',D.pocketIds(c).length===6);
for(const [x,y,fit] of [[6,0,true],[0,3,true],[4,1,true],[2,2,true],[1,3,false]]){c.ge=[];if(x)c.ge.push(row('battery',x,x*24,id));if(y)c.ge.push(row('small',y,null,id));check('mixed '+x+'xs '+y+'s',D.pocketNeedsReconcile(c)===!fit);}
c.ge=[];check('medium refused',D.pocketFit(c,defs.medium,1,id)===0);
c.rules.sp.carryRules={pocketXs:0,pocketS:3};check('zero individually bans',D.pocketFit(c,defs.battery,1,id)===0&&D.pocketFit(c,defs.small,3,id)===3);
c.rules.sp.carryRules={pocketXs:4,pocketS:3};c.ge=[row('battery',2,null,id)];check('custom ratio exact',D.pocketFit(c,defs.small,2,id)===1);
c.rules.sp.carryRules={pocketXs:-1,pocketS:2.5};check('invalid limits fall back',D.pocketLimits(c).xs===6&&D.pocketLimits(c).s===3);
c=hero();c.ge=[row('battery',12,288)];let original=c.ge[0].uid;D.pocketReconcile(c);
check('legacy 12 batteries 288 charges distributed',c.ge.length===2&&new Set(c.ge.map(g=>g.pocketId)).size===2&&c.ge.every(g=>g.qty===6)&&c.ge.reduce((a,g)=>a+g.left,0)===288&&c.ge.some(g=>g.uid===original));
const saved=JSON.stringify(c);check('repeated migration idempotent',D.pocketReconcile(c)===0&&JSON.stringify(c)===saved);
c=hero();c.ge=[row('battery',38,912),row('small',1)];D.pocketReconcile(c);check('overflow recovery no loss',c.ge.filter(g=>g.slot==='pocket').reduce((a,g)=>a+g.qty,0)===36&&c.ge.filter(g=>g.slot==='pocketRecovery').reduce((a,g)=>a+g.qty,0)===3&&c.ge.reduce((a,g)=>a+(g.left||0),0)===912);
c=hero();c.ge=[{uid:'pants1',id:'pants',slot:'worn',qty:1}];check('extender stable identity',D.pocketIds(c).includes('ext-pants1-0')&&D.pocketIds(c).length===10);
c.ge.push(row('battery',6,144,'ext-pants1-0'));for(let i=0;i<6;i++)c.ge.push(row('battery',6,144,'base-'+i));c.ge[0].slot='';D.pocketReconcile(c);check('removed extender recovers without moving to ground',c.ge[1].slot==='pocketRecovery'&&c.ge[1].qty===6&&c.ge[1].left===144);
c=hero();c.rules.setting.carryRules=false;c.ge=[row('battery',100,2400)];check('base mode no physical migration',D.pocketReconcile(c)===0&&c.ge[0].qty===100&&!c.ge[0].pocketId);
console.log(n+' pocket core checks passed');
