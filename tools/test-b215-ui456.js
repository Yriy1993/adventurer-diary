'use strict';
// Presentation helpers: actual catalogue, actual renderer fragments, deterministic fixture.
// No claim of browser layout, live broker or authorization testing.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let count=0;function check(n,x){assert.ok(x,n);console.log('PASS '+n);count++;}
const src=read('app7.js'),a6=read('app6.js'),html=read('index.html');
const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const ctx=vm.createContext({window:{innerWidth:390},localStorage:{getItem:()=>null,setItem(){} }});
vm.runInContext(read('data2.js'),ctx);const D=ctx.window.SW;D.act={};D.S={custom:{gear:[]}};D.find=(a,id)=>a.find(x=>x.id===id);D.esc=esc;D.ic=k=>'<svg><use href="#i-'+k+'"/></svg>';
vm.runInContext('var D=window.SW;'+src.slice(src.indexOf('  D.handLayout215='),src.indexOf('  /* ---------- клик ---------- */')),ctx);
const glyph=id=>D.gearGlyph215(D.find(D.GE,id)).match(/#i-([^"]+)/)?.[1];
check('all '+D.GE.length+' stock gear items use existing original SVG symbols',D.GE.every(x=>{const k=glyph(x.id);return k&&html.includes('id="i-'+k+'"');}));
check('pistol, rifle, heavy weapon, bow use distinct icons',new Set(['glock','barrett','m60','longbow'].map(glyph)).size===4);
check('carrier types are distinguished',new Set(['pouch','backpack','trunk','rigBelt','rigFrame'].map(glyph)).size===5);
check('helmet/boots/body armor/medicine/food/water differ',new Set(['helm','boots','leather','medkit','mre','waterskin'].map(glyph)).size===6);
check('stock definitions remain unchanged',!D.GE.some(x=>x.icon&&x.icon.includes('i-')));
check('instance override remains intact',D.gearGlyph215({...D.find(D.GE,'dagger'),icon:'★'})==='★');
const net=vm.createContext({esc,ic:D.ic,netFold:(key,title,body,open,cls)=>'<details class="'+cls+'"'+(open?' open':'')+'><summary>'+title+'</summary>'+body+'</details>',D:{}});
vm.runInContext(a6.slice(a6.indexOf('  function battleIdle248(data)'),a6.indexOf('  D.netCombatSnapshot=function'))+a6.slice(a6.indexOf('  function orderLink(r)'),a6.indexOf('  D.netMemoCardState=')),net);
const quick=(data,fresh=true)=>net.quickOrder215({code:'ROOM'},{fresh,data:{order:data}});
let list=[{name:'Я',active:true},{name:'<Друг>',completed:true},{name:'Выбыл',dead:true}];
let q=quick(list);
check('quick list and direct jump coexist',q.includes('Краткий порядок хода')&&q.includes('data-a="netbattlequick"')&&q.includes('data-id="ROOM"'));
check('current turn is marked, completed remains visible',q.includes('aria-current="step"')&&q.includes('Я · ходит')&&q.includes('&lt;Друг> · завершил'));
check('dead entry excluded from quick list',!q.includes('Выбыл'));
check('stale snapshot does not display names',!quick(list,false).includes('Я')&&!quick(list,false).includes('Краткий порядок'));
check('empty order still allows direct jump',!quick([]).includes('Краткий порядок')&&quick([]).includes('Порядок хода'));
const powers=src.slice(src.lastIndexOf("    var magic = '';"),src.indexOf('    var allies = supportAlliesHtml',src.lastIndexOf("    var magic = '';")));
check('combat powers have separate own, external and manual resource sections', ['quickPowers','learned-powers215','external-powers215','manual-pp215'].every(x=>powers.includes(x)));
check('learned power uses real personal aspect and existing casting handler',powers.includes('D.heroPower(c,x.id)')&&powers.includes('data-a="quickcast"')&&powers.includes('noAct'));
check('external effects retain no-own-PP manual mode and default collapsed in network',powers.includes("nsRows(c),!(c.campaign&&c.campaign.key)")&&powers.includes('без своих ПС'));
check('main sheet uses existing aspect editor and quick picker',read('app3.js').includes('power-main215')&&read('app3.js').includes('data-a="powerAspectOpen"')&&read('app3.js').includes('data-a="quickpick"'));
check('three presets still use existing independently editable handlers',src.includes('data-a="presetedit"')&&src.includes('data-layout-id="combat-kit-'));
check('hand actions remain in header, layout selector and both cards exist',(function(){const h=src.slice(src.indexOf('    var handsFrame ='),src.indexOf('    var handsFrame =')+2600);return h.includes('data-layout-id="combat-hands"')&&h.indexOf('actions215')>=0&&h.indexOf('actions215')<h.indexOf('D.hmSwitchHtml(c)')&&h.includes('hand-layout-')&&h.includes("handCard(c, d, 'hand1'")&&h.includes("handCard(c, d, 'hand2'");})());
check('master add fold retains the three original add actions', ['gcadd','netbattlepick','netnpcpick'].every(x=>read('app5.js').includes('data-a="'+x+'"'))&&read('app5.js').includes("D.foldBlock('gm-add215'"));
check('all original dock controls remain in app', ['Счётчики','Манёвры','Доступ','Боезапас','Силы','Памятка','Призывы'].every(x=>src.includes(x)));
check('direct network battle navigation is captured for return', read('app2.js').includes('[data-a="netbattlequick"],[data-a="netbattleopen"]'));
console.log(count+' b215 UI 4–6 checks passed');
