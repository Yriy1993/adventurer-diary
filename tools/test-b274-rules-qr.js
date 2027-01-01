'use strict';
// Exact production QR compression and import, no browser/QR hardware.
// Explicit false and empty strings in a full rule snapshot must override
// the recipient's prior nondefault local values. Legacy codes remain readable.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {boot,read}=require('./historical-test-harness');
function runtime(){const h=boot({expose:{'app6.js':'D.__qrPack274=pkObj;'}});vm.runInContext(read('pako.min.js'),h.ctx,{filename:'pako.min.js'});h.ctx.window.pako=h.ctx.pako;h.D.__testPako274=h.ctx.pako;return h.D;}
const from=runtime(),into=runtime();const clone=x=>JSON.parse(JSON.stringify(x));
from.S.rules.electricBase='';from.S.rules.fixedAspect='';from.S.rules.humanEdge=false;
from.S.rules.setting.carryRules=false;from.S.rules.sp.carryRules={mult:3,beltSlots:0};
from.S.states={};const source=clone(from.S.rules);
into.S.rules.electricBase=7;into.S.rules.fixedAspect='Электричество';into.S.rules.humanEdge=true;into.S.rules.setting.carryRules=true;
let failures=0,passed=0;
function check(name,v){if(v){passed++;console.log('PASS '+name);}else{failures++;console.error('FAIL '+name);}}
const code=from.codePack(JSON.stringify({t:'rules',d:{rules:source,states:{}}}));
const decoded=JSON.parse(from.codeUnpack(code)).d.rules;
check('production packed QR used',/^[ibj]/.test(code));
check('rule codec preserves false and reset strings',decoded.humanEdge===false&&decoded.electricBase===''&&decoded.fixedAspect===''&&decoded.setting.carryRules===false);
check('complete source rule snapshot round-trips exactly',JSON.stringify(Object.keys(source).sort())===JSON.stringify(Object.keys(decoded).sort())&&Object.keys(source).every(k=>JSON.stringify(decoded[k])===JSON.stringify(source[k])));
let freshDecoded=null;try{freshDecoded=JSON.parse(into.codeUnpack(code));}catch(e){}
check('fresh independent receiver decodes indexed payload without first sharing',freshDecoded?.t==='rules');
into.qrApply(code);
check('import clears prior numerical/aspect rules and false toggles',into.S.rules.electricBase===''&&into.S.rules.fixedAspect===''&&into.S.rules.humanEdge===false&&into.S.rules.setting.carryRules===false);
check('existing numeric zero preserved',decoded.sp?.carryRules?.beltSlots===0&&into.S.rules.sp?.carryRules?.beltSlots===0);
const previous=Buffer.from(JSON.stringify({t:'rules',d:{rules:{attrPts:7,jointpw:['armor']},states:{}}}),'utf8').toString('base64url');
into.qrApply(previous);
check('legacy plain rule payload still imports without inventing fields',into.S.rules.attrPts===7&&into.S.rules.jointpw[0]==='armor'&&into.S.rules.electricBase==='');
// Explicitly exercise the actual indexed serializer regardless of which
// shorter envelope the adaptive packer selected for a particular payload.
const indexed=o=>'i'+Buffer.from(from.__testPako274.deflateRaw(JSON.stringify(from.__qrPack274(o,true)),{level:9})).toString('base64url');
const freshItem=runtime(),item=from.GE.find(x=>x.id==='dagger');
let itemDecoded=null;try{itemDecoded=JSON.parse(freshItem.codeUnpack(indexed({t:'item',d:item})));}catch(e){}
check('fresh indexed item preserves actual catalogue id',itemDecoded?.d?.id===item.id);
const c=from.norm(from.mk());c.ge=[{id:'dagger',uid:'fixture-uid',qty:2}];c.pw=[{id:'armor'}];
let charDecoded=null;try{charDecoded=runtime().norm(JSON.parse(runtime().codeUnpack(indexed({t:'char',d:c}))).d);}catch(e){}
check('fresh indexed character preserves item quantity and learned power',charDecoded?.ge?.[0]?.id==='dagger'&&charDecoded.ge[0].qty===2&&charDecoded.pw[0]?.id==='armor');
console.log(passed+' PASS / '+failures+' FAIL rule QR checks');assert.equal(failures,0);
