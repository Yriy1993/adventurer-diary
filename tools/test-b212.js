'use strict';
// Load actual project catalogue and app1. A detached persistent profile;
 // no external broker. Incoming receipt path is the actual app6 function.
const assert=require('node:assert/strict');
const {boot}=require('./historical-test-harness');const {D,store,ctx}=boot();let n=0;
function check(s,v){assert.ok(v,s);console.log('PASS '+s);n++;}
D.toast=()=>{};D.render=()=>{};D.mc=()=>{};D.cur=()=>D.S.chars[0];D.touch=()=>{};D.injHealCheck=()=>{};
check('exact six catalogue races',Object.keys(D.RC).length===6);
check('actual existing starting attributes all families',D.start('elf').agility===6&&D.start('dwarf').vigor===6&&D.start('halfling').spirit===6&&D.start('automaton').vigor===6&&D.start('human').vigor===4&&D.start('halfelf').agility===4);
let r=D.raceTraits('automaton');check('automaton exact structured physiological traits',r.repairNotHealing&&r.doesNotBreathe&&r.doesNotEat&&r.doesNotSleep&&r.poisonImmune&&r.diseaseImmune&&r.racialHindrances.includes('clueless'));
check('no fabricated damage immunity or numerical vulnerability',r.damageImmunities.length===0&&D.racialExposure({race:'automaton'},'water')==='manual'&&D.racialExposure({race:'automaton'},'electricity')==='manual');
check('explicit poison and disease known, unknown race/type neutral',D.racialExposure({race:'automaton'},'poison')==='immune'&&D.racialExposure({race:'automaton'},'disease')==='immune'&&D.racialExposure({race:'unknown'},'poison')==='normal'&&D.racialExposure({race:'automaton'},'unknown')==='normal');
check('night vision only listed families, no other invented traits',D.raceTraits('elf').nightVision&&D.raceTraits('dwarf').nightVision&&D.raceTraits('halfelf').nightVision&&!D.raceTraits('human').nightVision&&!D.raceTraits('halfling').nightVision);
check('physical descriptive default and unknown multi-use weapon',D.impactOf(D.gd('club')).physical==='blunt'&&D.impactOf(D.gd('dagger')).physical==='unknown'&&D.impactOf(D.gd('flamer')).extra==='fire');
check('invalid arbitrary type rejected by existing patch validator',!D.instancePatchValid({physicalType:'madeUp'})&&D.instancePatchValid({physicalType:'chop',extraImpact:'electricity'}));
let g={id:'club',uid:'i',qty:1,ov:{def:{w:0,n:'Клуб'},impact:{physicalType:'pierce',extraImpact:'water'}}};
let c=D.norm(D.mk());c.id='r212';c.locked=true;c.race='automaton';c.ge=[g];c.res.wo=2;c.res.fa=2;c.res.sh=true;D.S.chars=[c];
check('existing override and new typed metadata coexist without ov.def changes',D.itemOf(c,g).physicalType==='pierce'&&D.itemOf(c,g).extraImpact==='water'&&D.itemOf(c,g).w===0&&!('physicalType' in g.ov.def));
check('selected aspect only, not examples or non-attack',D.powerImpact(D.pwr('blast'))==='unknown'&&D.powerImpact({cat:'attack',aspect:'Электричество'})==='electricity'&&D.powerImpact({cat:'support',aspect:'Электричество'})==='unknown');
check('actual net heal blocks wound healing only',!D.netPowerHeal(c,'healing',8)&&!D.netPowerHeal(c,'greaterHealing',8)&&c.res.wo===2);
check('succor not blocked as wound healing',D.netPowerHeal(c,'succor',4)&&c.res.wo===2&&c.res.fa===1&&!c.res.sh);
let potion={id:'potionHeal',qty:1,left:1};check('direct legacy consumable guard prevents consumption',D.useConsumable(c,potion,-1)===null&&potion.left===1&&c.res.wo===2);
const room={roomId:'room',masterDid:'GM'},req={id:'heal-1',heroId:c.id,powerKind:'heal',powerId:'healing',roll:8};
D.campaignHero=()=>c;D.netCommandBarrier=()=>{};D.S.netReceipts=[];let notices=[];D.toast=x=>notices.push(x);
check('incoming target rejects and persists generic receipt once',D.netBattleIncomingApply(room,req)==='rejected'&&D.netBattleIncomingApply(room,req)==='rejected'&&c.res.wo===2&&D.S.netReceipts.length===1&&D.S.netReceipts[0].result==='rejected'&&!D.S.netReceipts[0].notice&&notices.length===1);
c.race='human';check('replay after race change cannot apply rejected event',D.netBattleIncomingApply(room,req)==='rejected'&&c.res.wo===2);
check('ordinary target heals normally via same durable receipt path',D.netBattleIncomingApply(room,{...req,id:'heal-2'})==='applied'&&c.res.wo===0&&D.S.netReceipts.length===2);
console.log(n+' b212 racial/type/receipt checks passed');
