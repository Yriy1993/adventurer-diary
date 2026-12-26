'use strict';
// Category routing and local preferences; real ledger remains covered by b199.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','campaign-public.js'),'utf8');
let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
const room=(id,text)=>({id,name:'Одинаковое имя',publicData:{notes:text,chronicle:[{id:'event-'+id,title:'Событие '+id,text:'Дата '+id,at:1}]},players:[]});
function boot(store=new Map(),guest=false){
 const r1=room('one','Текст первой'),r2=room('two','Текст второй'),g={...room('guest','Гостевая общая'),code:'GUEST001',roomId:'three',masterDid:'GM'},c={id:'hero'},cg={id:'guestHero',campaign:{key:'three|GM'}};
 let renders=0,opens=0,news=0,events={},sends=[];
 const esc=x=>String(x??'').replace(/[<>&"]/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[ch]));
 const D={S:{rooms:[r1,r2],chars:[c,cg]},ui:{v:'notes',lastCharId:'hero'},views:{notes:()=>'<div>ЛИЧНЫЙ ДНЕВНИК</div>'},tabs:{nt:{f:()=>'<div>ЛИЧНЫЙ ЛИСТ</div>'}},act:{noteopen(){opens++;}},noteNew(){news++;},render(){renders++;},esc,cp:x=>JSON.parse(JSON.stringify(x)),ic:()=>'',foldBlock:(k,t,b)=>t+b,uid:()=> 'x',netIsGuest:()=>guest,cur:()=>null,get:id=>[c,cg].find(y=>y.id===id),localCampaignRooms:x=>x===c?[r1]:[],campaignHero:r=>r===g?cg:null,campaignKey:r=>r.roomId+'|'+r.masterDid,net:{online:{campaigns:()=>[g],state:{active:false},selfDid:()=> 'P1',publicEdit(...args){sends.push(args);}}}};
 const document={addEventListener:(k,fn)=>events[k]=fn,querySelectorAll:()=>[]};
 vm.runInNewContext(src,{window:{SW:D},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},TextEncoder,TextDecoder,console});
 const tab=k=>D.act.notesCategory(null,{dataset:{kind:k}}),pick=k=>events.change({target:{matches:q=>q==='[data-notes-campaign]',value:k}});
 return {D,c,cg,r1,r2,g,tab,pick,store,sends,counts:()=>[renders,opens,news]};
}
let h=boot(),D=h.D,diary=()=>D.views.notes(),sheet=()=>D.tabs.nt.f(h.c);
check('private default in both views; three category buttons',diary().includes('ЛИЧНЫЙ ДНЕВНИК')&&sheet().includes('ЛИЧНЫЙ ЛИСТ')&&(diary().match(/data-a="notesCategory"/g)||[]).length===3);
h.tab('notes');check('shared diary defaults to last hero campaign, picker labels same names uniquely',diary().includes('host:one')&&diary().includes('host:two')&&diary().includes('data-room="one"')&&!diary().includes('ЛИЧНЫЙ ДНЕВНИК')&&!diary().includes('data-room="two"'));
h.pick('host:two');check('explicit campaign switch affects diary only',diary().includes('data-room="two"')&&sheet().includes('data-room="one"'));
h.tab('chronicle');check('only chronicle panel rendered',diary().includes('data-kind="chronicle"')&&diary().includes('Событие two')&&!diary().includes('class="public-panel" data-public-panel="host:one"')&&!diary().includes('ЛИЧНЫЙ ДНЕВНИК'));
let restored=boot(h.store);check('selected category and campaign restored after reload',restored.D.views.notes().includes('data-room="two"')&&restored.D.views.notes().includes('Событие two'));
h.pick('');check('empty selection does not silently select wrong room',!diary().includes('class="public-panel"'));
h.pick('invalid');check('invalid campaign choice rejected',!diary().includes('class="public-panel"'));
h.tab('invalid');check('invalid category rejected',diary().includes('aria-pressed="true"')&&diary().includes('data-kind="chronicle" aria-pressed="true"'));
D.noteNew();check('private creation forces private editor, never sends',diary().includes('ЛИЧНЫЙ ДНЕВНИК')&&h.counts()[2]===1&&h.sends.length===0);
h.tab('notes');D.act.noteopen();check('private open forces private editor',diary().includes('ЛИЧНЫЙ ДНЕВНИК')&&h.counts()[1]===1);
let guest=boot(new Map(),true);guest.tab('notes');check('guest does not see local master room choices',!guest.D.views.notes().includes('host:one')&&guest.D.views.notes().includes('data-room="GUEST001"'));
check('guest hero sees only bound shared records; foreign master hero denied',guest.D.tabs.nt.f(guest.cg).includes('data-room="GUEST001"')&&!guest.D.tabs.nt.f(guest.c).includes('class="public-panel"'));
check('no view or picker sends public edits',guest.sends.length===0&&h.sends.length===0);
console.log(count+' b200 notes UI routing checks passed');
