'use strict';
// Actual state normalizer, campaign keys and the folder projection, independent profiles.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),cp=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
function boot(store=new Map(),invites=[]){
 const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console,setTimeout:()=>1,clearTimeout(){}});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);let D=ctx.window.SW;D.load();
 const src=read('app2.js'),a=src.indexOf('  D.campaignFolders=function('),b=src.indexOf('  function folderSignature',a);
 vm.runInContext('(function(D){'+src.slice(a,b)+'})(window.SW);',ctx);
 D.net={online:{state:{active:false,role:'guest'},campaigns:()=>invites}};return {D,store};
}
let host=boot(),D=host.D;
let rules={rules:cp(D.S.rules),states:{},sig:D.rulesSig()};
let g1={code:'GUEST001',roomId:'a',masterDid:'GM1',name:'Одинаковое',rulesData:cp(rules),rulesRev:1,rulesHave:1},g2={...g1,code:'GUEST002',masterDid:'GM2'},invites=[g1,g2];
D.net.online.campaigns=()=>invites;
D.S.rooms=[{id:'a',name:'Одинаковое',rulesData:cp(rules),npcs:[]},{id:'b',name:'Одинаковое',rulesData:cp(rules),npcs:[]}];
function hero(id){let c=D.mk();c.id=id;c.name=id;c.rulesSig=rules.sig;D.S.chars.push(c);return c;}
let free=hero('free'),npc=hero('npc'),master=hero('master'),guest=hero('guest'),broken=hero('broken'),draft=hero('draft');
D.S.rooms[0].npcs.push({id:'localnpc',heroId:npc.id,fighter:{name:'Hidden'}});
master.hostCampaign={roomId:'b',role:'hero'};master.campaign={key:'',name:'Одинаковое',data:cp(rules),rev:1};
draft.hostCampaign={roomId:'a',role:'npc-pending'};draft.campaign={key:'',name:'Одинаковое',data:cp(rules),rev:1};
check('guest bind succeeds for eligible hero',D.bindCampaignHero(guest,g1));
broken.campaign={key:'missing',name:'Потерянная привязка',data:cp(rules),rev:1};
const groups=()=>D.campaignFolders(),rows=id=>groups().find(g=>g.id===id).rows.map(c=>c.id);
check('same names and different identity never merge',groups().filter(g=>g.name==='Одинаковое').length===4);
check('host NPC and pending draft are actual single local sheets',rows('host:a').join(',')==='npc,draft');
check('host hero independent room',rows('host:b').join(',')==='master');
check('guest only its own bound sheet',rows('guest:'+D.campaignKey(g1)).join(',')==='guest'&&rows('guest:'+D.campaignKey(g2)).length===0);
check('free and broken groups keep access',rows('free')[0]==='free'&&rows('broken')[0]==='broken');
check('every local sheet rendered once',groups().flatMap(g=>g.rows).length===D.S.chars.length&&new Set(groups().flatMap(g=>g.rows.map(c=>c.id))).size===D.S.chars.length);
check('one-active-campaign and local NPC cannot be bound as guest',!D.bindCampaignHero(free,g1)&&!D.bindCampaignHero(npc,g2)&&!D.bindCampaignHero(master,g2)&&!D.bindCampaignHero(draft,g2));
D.S.rooms[0].name='Новое название';g1.name='Переименование игрока';
check('rename uses authoritative existing identity',groups().find(g=>g.id==='host:a').name==='Новое название'&&groups().find(g=>g.id==='guest:'+D.campaignKey(g1)).name===g1.name);
D.detachCampaign(guest);check('leaving retains rules and sheet in free group',rows('free').includes('guest')&&guest.campaign.data.sig===rules.sig);
const dup=D.norm(master);dup.id='duplicate';D.detachCampaign(dup);D.S.chars.push(dup);
check('independent clone retains rules not membership',rows('free').includes('duplicate')&&dup.campaign.data.sig===rules.sig);
D.save();D=boot(host.store,invites).D;
check('F5 restores host membership, NPC and free projection',rows('host:a').join(',')==='npc,draft'&&rows('host:b')[0]==='master'&&rows('free').includes('duplicate'));
D.S.rooms[0].npcs=[];check('removed legacy NPC remains in free',rows('free').includes('npc'));
let bad=D.norm({id:'bad',campaign:{key:'broken',name:'Не читаются правила'}});D.S.chars.push(bad);check('damaged rules retain visible recoverable sheet',rows('broken').includes('bad')&&!bad.campaign&&bad.campaignBroken);
let independent=boot(new Map(),[g1]).D;check('independent guest profile has no host NPC/other profile sheets',independent.campaignFolders().flatMap(g=>g.rows).length===0);
console.log(count+' b197 campaign folder checks passed');
