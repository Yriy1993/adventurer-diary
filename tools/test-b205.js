'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const s=fs.readFileSync(path.join(__dirname,'../app5.js'),'utf8'),D={CARDS:['2','3','4','5','6','7','8','9','10','В','Д','К','Т'],SUITS:['♠','♥','♦','♣'],hs:()=>false};
new Function('D',s.slice(s.indexOf('  D.cardVal ='),s.indexOf('  function miniCard')))(D);
let n=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);n++;}
function deck(seq){let d=D.initDeck(()=>0);d.pool=Array.from({length:54},(_,i)=>i).filter(i=>!seq.includes(i)).concat(seq.slice().reverse());return d;}
check('54 physical card identities including two jokers',D.initDeckValid(D.initDeck())&&D.initCard(52).j&&D.initCard(53).j);
for(const [seq,edges,expected,count] of [[[0],[],0,1],[[12,0,16],['quick'],16,3],[[16],['quick'],16,1],[[8,44],['levelHeaded'],44,2],[[8,28,48],['improvedLevelHeaded'],48,3],[[8,28],['levelHeaded','quick'],28,2],[[4,12,0,20],['levelHeaded','quick'],20,4],[[4,12,28],['levelHeaded','improvedLevelHeaded','quick'],28,3],[[52,0],['levelHeaded'],52,2],[[0,53],['levelHeaded'],53,2],[[0,3],['levelHeaded'],0,2]]){
 const d=deck(seq),h=D.initDraw(d,'one',edges,false);
 check('deterministic '+seq+'/'+edges,h.best===expected&&h.drawn.length===count&&d.pool.length===54-count&&D.initDeckValid(d));
 const serial=JSON.stringify(d),reload=JSON.parse(serial);let same=D.initDraw(reload,'one',edges,false);
 check('persisted duplicate '+seq,JSON.stringify(reload)===serial&&same.best===expected);
}
let d=deck([0,4,8]);D.initDraw(d,'a',[],true);D.initDeckAdvance(d,[]);check('without Joker discard remains unavailable',d.pool.length===53&&d.discard[0]===0);
D.initDraw(d,'a',[],true);D.initDeckAdvance(d,[]);check('second round decreases pool',d.pool.length===52&&d.discard.length===2);
d=deck([52,53,4]);D.initDraw(d,'a',[],true);D.initDraw(d,'b',[],true);check('two distinct Jokers coexist without reset',d.joker&&d.pool.length===52);
D.initDeckAdvance(d,[],()=>0);check('Joker shuffles at next preparation only',d.pool.length===54&&!d.joker&&d.hands.length===0);
d=deck([16,52]);D.initDraw(d,'held',[],true);D.initDraw(d,'joker',[],true);D.initDeckAdvance(d,['held','joker'],()=>0);check('hold ordinary remains unavailable, Joker expires',d.hands.length===1&&d.hands[0].best===16&&d.pool.length===53&&!d.pool.includes(16));
d=deck([]);for(let i=0;i<54;i++)D.initDraw(d,String(i),[],true);const before=JSON.stringify(d);check('exhaustion no mutation',D.initDraw(d,'new',['quick'],false)===null&&JSON.stringify(d)===before);
check('invalid duplicated IDs rejected',!D.initDeckValid({...d,pool:[1]}));
let rec=deck([16,20,24]);D.initDraw(rec,'hold',[],true);D.initDraw(rec,'used',[],true);D.initDeckAdvance(rec,['hold']);check('explicit recycle only available discard, never held',D.initDeckRecycle(rec,()=>0)&&rec.pool.length===53&&!rec.pool.includes(16)&&rec.discard.length===0&&D.initDeckValid(rec));

let a=deck([1]),b=deck([1]);D.initDraw(a,'one',[],true);check('independent decks',b.pool.length===54&&a.pool.length===53);
console.log(n+' b205 deck checks passed');
