/* Incoming damage receipt/notification, using real calculation and damage application. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const app=read('app6.js'),damage=read('app4.js'),forms=read('app7.js'),net=read('net.js');
function slice(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
const room={roomId:'room',masterDid:'master',code:'ABCD2345'},hero={id:'hero',locked:true,res:{wo:0,sh:false,log:[]},states:[],summoned:[]};
let count=0,stored,fail=false,toasts=[];
const D={S:{netReceipts:[],chars:[hero]},KEY:'sheet',cp:x=>JSON.parse(JSON.stringify(x)),plu:(n,a,b,c)=>n===1?a:b,withHeroRules:(c,f)=>f(),campaignHero:()=>hero,dv:()=>({tough:6,arm:0}),touch(){},cur:()=>hero,render(){},dyingMaybe(){},formOf:c=>c.summoned.find(x=>x.isTransform),formRestoreWeapons(){},toast:(text,kind)=>toasts.push({text,kind}),netPowerHeal:()=>true};
const storage={setItem:(k,v)=>{if(fail)throw Error('storage');stored=v;}};
new Function('D','localStorage','document','var noticeSound=false;'+slice(damage,'  D.calcDamage =','  D.dmgBlock =')+slice(forms,'  D.FORM_W =','  /* R56b: атрибут формы')+slice(app,'  function noticeTitle','  A.netnoticesound=')+slice(app,'  D.netBattleIncomingApply=','  function damageSender'))(D,storage,{getElementById:()=>null});
function check(name,condition){assert.ok(condition,name);console.log('PASS '+name);count++;}
const send=(id,damage,extra={})=>D.netBattleIncomingApply(room,{id,heroId:'hero',damage,ap:0,...extra});
check('hit gives one consolidated toast and actual wound',send('hit',10)==='applied'&&hero.res.wo===1&&hero.res.sh&&toasts.length===1&&toasts[0].text.includes('Раны: +1')&&toasts[0].text.includes('Шок'));
check('notice and receipt persisted together',JSON.parse(stored).netReceipts[0].notice.kind==='combat'&&JSON.parse(stored).chars[0].res.wo===1);
check('duplicate delivery does not repeat damage or toast',send('hit',10)==='applied'&&hero.res.wo===1&&toasts.length===1);
D.S.netReceipts=JSON.parse(stored).netReceipts;
check('duplicate after reload still silent',send('hit',10)==='applied'&&toasts.length===1);
check('nonpenetrating damage reports no penetration',send('miss',2)==='applied'&&toasts.length===2&&toasts[1].text.includes('Не пробил Стойкость')&&hero.res.wo===1);
check('incapacitation shown in single combined toast',send('dying',30)==='applied'&&hero.res.wo===4&&toasts.length===3&&toasts[2].text.includes('Раны: +3')&&toasts[2].text.includes('При смерти'));
fail=true;const old=JSON.stringify(hero);
check('failed storage rolls back and no toast',send('failed',12)===null&&JSON.stringify(hero)===old&&toasts.length===3&&!D.S.netReceipts.some(x=>x.id==='battle:failed'));fail=false;
check('wrong hero rejected and silent',send('wrong',12,{heroId:'other'})==='rejected'&&toasts.length===3);
check('healing is not mislabeled as damage',send('heal',0,{powerKind:'heal',powerId:'healing',roll:4})==='applied'&&toasts.length===3);
hero.res.wo=0;hero.res.sh=false;hero.states=[];hero.summoned=[{id:'form',isTransform:true,wounds:0}];
check('form damage reports form wounds, not hero wounds',send('form-hit',10)==='applied'&&hero.res.wo===0&&hero.summoned[0].wounds===1&&toasts.length===4&&toasts[3].text.includes('Раны формы: +1')&&!toasts[3].text.includes('Шок'));
check('defeated form gets correct combined message',send('form-dead',14)==='applied'&&hero.summoned.length===0&&toasts.length===5&&toasts[4].text.includes('Форма повержена'));
const list=new Function('SW','onlCampaignList','noticeRead','guestChatRead',slice(net,'  function noticeList','  function noticeReceive')+'return noticeList;')(D,()=>[room],()=>[],()=>[]);
check('private combat notices included in existing history',list(room.code).length===5&&list('not-my-room').length===0);
console.log(count+' damage-notice checks passed');
