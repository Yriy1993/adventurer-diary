'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const a=fs.readFileSync(path.join(__dirname,'../app1.js'),'utf8'),cp=x=>JSON.parse(JSON.stringify(x));
const base={id:'bag',n:'Bag',c:'carrier',w:2,p:20,sz:'m',capM:4,capL:1,mount:'back'},D={gd:id=>id==='bag'?base:null,rulesFor:c=>({carrierOv:c?.rules||{}})};
new Function('D','cp',a.slice(a.indexOf('  D.effectiveWeight='),a.indexOf('  D.traitTxt =')))(D,cp);
let n=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);n++;}
let c={rules:{bag:{capM:8,w:3}}},g={id:'bag',uid:'a',qty:1,ov:{w:1,def:{capM:0,w:0,p:0,n:'A'}},ench:{perm:{name:'ench'}}};
let it=D.itemOf(c,g),editable=D.instanceEditable(c,g);
check('instance zero capacity weight price override both rule and legacy',it.capM===0&&it.w===0&&it.p===0);
check('editing base does not bake enchantment',editable.n==='A'&&it.n==='A (ench)');
check('same catalogue second instance unchanged except campaign rule',D.itemOf(c,{id:'bag'}).capM===8&&base.capM===4&&base.w===2);
check('serialization preserves exact override independently',D.itemOf(c,cp(g)).capM===0&&D.itemOf(c,cp(g)).w===0);
check('portable resolver honors same override',D.itemOf(null,cp(g),id=>base).n==='A (ench)'&&D.itemOf(null,cp(g),id=>base).capM===0);
for(const [msg,p] of [['UID forbidden',{uid:'x'}],['qty forbidden',{qty:2}],['mag forbidden',{mag:7}],['negative weight',{w:-1}],['fraction capacity',{capM:1.5}],['unknown category',{c:'other'}],['unknown zone',{zoneCaps:{xyz:1}}],['prototype forbidden',JSON.parse('{"__proto__":{"w":0}}')],['unsafe icon image',{img:'javascript:alert(1)'}]])check(msg,!D.instancePatchValid(p));
check('valid zero and array/filter fields',D.instancePatchValid({capacity:0,w:0,ap:0,allowItems:[],zoneCaps:{pocket:0},full:'',isContainer:false}));
console.log(n+' instance core checks passed');
