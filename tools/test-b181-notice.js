/* Incoming damage receipt/notification, using real calculation and damage application. */
const assert=require('node:assert/strict');
const {boot}=require('./historical-test-harness');
const store=new Map(),room={roomId:'room',masterDid:'master',code:'ABCD2345'};
let count=0,fail=false,toasts=[];
function start(){
  const {D}=boot({store,write(k,v){if(fail)throw Error('storage');store.set(k,v);},expose:{'net.js':'SW.__noticeTest274={list:noticeList,setRooms:rs=>{onlCampaignList=()=>rs;}};'}});
  D.load();D.campaignHero=()=>D.get('hero');D.cur=()=>null;D.toast=(text,kind)=>toasts.push({text,kind});D.__noticeTest274.setRooms([room]);return D;
}
let D=start(),hero=D.norm(D.mk());hero.id='hero';hero.locked=true;hero.at.vigor=8;hero.res.wo=0;hero.res.sh=false;hero.states=[];D.S.chars=[hero];D.save();
function check(name,condition){assert.ok(condition,name);console.log('PASS '+name);count++;}
const send=(id,damage,extra={})=>D.netBattleIncomingApply(room,{id,heroId:'hero',damage,ap:0,...extra});
check('hit gives one consolidated toast and actual wound',send('hit',10)==='applied'&&hero.res.wo===1&&hero.res.sh&&toasts.length===1&&toasts[0].text.includes('Раны: +1')&&toasts[0].text.includes('Шок'));
check('notice and receipt persisted together',JSON.parse(store.get(D.KEY)).netReceipts[0].notice.kind==='combat'&&JSON.parse(store.get(D.KEY)).chars[0].res.wo===1);
check('duplicate delivery does not repeat damage or toast',send('hit',10)==='applied'&&hero.res.wo===1&&toasts.length===1);
D=start();hero=D.get('hero');
check('duplicate after reload still silent',send('hit',10)==='applied'&&toasts.length===1);
check('nonpenetrating damage reports no penetration',send('miss',2)==='applied'&&toasts.length===2&&toasts[1].text.includes('Не пробил Стойкость')&&hero.res.wo===1);
check('incapacitation shown in single combined toast',send('dying',30)==='applied'&&hero.res.wo===4&&toasts.length===3&&toasts[2].text.includes('Раны: +3')&&toasts[2].text.includes('При смерти'));
fail=true;const old=JSON.stringify(hero);
check('failed storage rolls back and no toast',send('failed',12)===null&&JSON.stringify(hero)===old&&toasts.length===3&&!D.S.netReceipts.some(x=>x.id==='battle:failed'));fail=false;
check('wrong hero rejected and silent',send('wrong',12,{heroId:'other'})==='rejected'&&toasts.length===3);
check('healing is not mislabeled as damage',send('heal',0,{powerKind:'heal',powerId:'healing',roll:4})==='applied'&&toasts.length===4&&toasts[3].text.includes('Исцеление: снято ран 1')&&!toasts[3].text.includes('Полученный урон')&&toasts[3].kind==='ok');
const healed=hero.res.wo;
check('healing receipt is positive and duplicate does not heal or notify twice',D.S.netReceipts.find(x=>x.id==='battle:heal')?.notice?.kind==='good'&&send('heal',0,{powerKind:'heal',powerId:'healing',roll:4})==='applied'&&hero.res.wo===healed&&toasts.length===4);
hero.res.wo=0;hero.res.sh=false;hero.states=[];hero.summoned=[{id:'form',powerId:'shapeChange',name:'Synthetic beast',isTransform:true,remain:10,wounds:0,frozenWeapons:[],stats:{tgh:6,arm:0,par:5,pace:6,size:0,at:{ag:6,st:6,vg:8},sk:{fighting:6},atk:[]}}];
check('form damage reports form wounds, not hero wounds',send('form-hit',10)==='applied'&&hero.res.wo===0&&hero.summoned[0].wounds===1&&toasts.length===5&&toasts[4].text.includes('Раны формы: +1')&&!toasts[4].text.includes('Шок'));
check('defeated form gets correct combined message',send('form-dead',14)==='applied'&&hero.summoned.length===0&&toasts.length===6&&toasts[5].text.includes('Форма повержена'));
const list=D.__noticeTest274.list;
check('private combat notices included in existing history',list(room.code).length===6&&list('not-my-room').length===0);
console.log(count+' damage-notice checks passed');
