'use strict';
// Exercise the live occupancy/projection functions without a DOM; the full
// Chromium suite tests actual saves, groups, transactions and event handlers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app7.js'),'utf8');
let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
const extract=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j);};
const defs={bag:{c:'carrier',mount:'back'},pouch:{c:'carrier',mount:'belt'},gun:{c:'ranged'},quiver:{c:'rig',quiverOnly:true},arrows:{c:'ammo',quiverOnly:true},rig:{c:'rig',zoneCaps:{pocket:4}},cell:{c:'misc'}};
const D={itemOf:(c,g)=>defs[g.id],mountOf:g=>g.mount,rulesFor:c=>({setting:{carryRules:c.expanded}}),pocketEnabled:c=>c.expanded,pocketIds:()=>['a','b','c'],pocketLabel:(c,id)=>id,pocketUsage:(c,id)=>({xs:c.ge.filter(g=>g.pocketId===id).reduce((n,g)=>n+g.qty,0),s:0}),pocketLimits:()=>({xs:3,s:1}),zoneCap:(c,z)=>z.cap};
const zoneCount=new Function('D',extract('  function contHit(', '  D.zoneCap = zoneCap;')+'return zoneCount;')(D);
new Function('D',extract('  D.zoneCells=function(', '  function zoneGroup('))(D);
const c={expanded:true,ge:[{uid:'1',id:'bag',slot:'worn'},{uid:'2',id:'pouch',slot:'worn'},{uid:'3',id:'gun',slot:'belt'},{uid:'4',id:'rig',slot:'worn'},{uid:'5',id:'quiver',slot:'worn',qz:'chest'},{uid:'6',id:'arrows',slot:'chest',qty:5},{uid:'7',id:'cell',slot:'pocket',pocketId:'a',qty:2},{uid:'8',id:'cell',slot:'pocket',pocketId:'a',qty:1},{uid:'9',id:'cell',slot:'',car:'1'}]};
const snapshot=JSON.stringify(c);
check('back actual worn backpack only',D.zoneOccupants(c,'back').map(x=>x.uid).join()==='1');
check('belt actual worn pouch and firearm, exact count',zoneCount(c,'belt')===2&&D.zoneOccupants(c,'belt').map(x=>x.uid).join()==='2,3');
check('quiver mounts to exact chest and arrow entry counted separately',zoneCount(c,'chest')===2&&D.zoneOccupants(c,'chest').map(x=>x.uid).join()==='5,6');
check('rig extends but does not occupy invented pocket',zoneCount(c,'pocket')===1);
let projected=D.zoneCells(c,{id:'pocket',n:'Карманы',cap:3});
check('pocket physical IDs, two entries in same cell and three pieces',projected.length===3&&projected[0].rows.length===2&&projected[0].usage.xs===3&&!projected[1].rows.length);
check('belt projected display only index and full occupancy',D.zoneCells(c,{id:'belt',n:'Пояс',cap:2}).map(x=>x.rows[0].uid).join()==='2,3');
check('projection leaves original data byte exact',JSON.stringify(c)===snapshot);
c.expanded=false;
check('base no worn slot count and no physical pocket IDs generated',zoneCount(c,'belt')===1&&zoneCount(c,'back')===0&&D.zoneCells(c,{id:'pocket',n:'Карманы',cap:3}).length===1);
console.log(count+' b211 projection checks passed');
