'use strict';
const assert=require('node:assert/strict');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const ids={master:{campaignId:'s291'}},actors=[{did:'P1',heroId:'h1'},{did:'P2',heroId:'h2'},{did:'P3',heroId:'h3'}];let H=setupGM(ids,actors,40),D=H.D;
const r=()=>D.S.rooms[0],p=()=>r().party,view=did=>D.partyTest.view(r(),did,[],0);
r().players.forEach(a=>a.build=291);D.save();
let i=0,n=0;const cmd=(type,fields={},did='@master',hero)=>D.partyTest.hostCommand(r(),did,{id:'scene291-'+(++i),type,expected:p().rev,...(hero?{hero}:{}),...fields});
function test(name,fn){assert.ok(fn(),name);console.log('PASS '+name);n++;}
const hidden={id:'secret291',name:'SECRET-HIDDEN',param:'notice',mod:-2,dc:7,free:null,hidden:true,after:'',when:'success'};
const later={id:'public291',name:'Открыть',param:'lockpicking',mod:0,dc:4,free:2,hidden:false,after:hidden.id,when:'success'};
const spec={title:'SECRET-TITLE',description:'SECRET-PRIVATE',public287:'Сцена: осмотр',reward:'',money:0,site:'',scene:{rev:0,name:'Условия',light:0,weather:'',surface:''},actors:[],loot:[],checks291:{free:1,steps:[hidden,later]},people291:actors.slice(0,2).map(a=>({did:a.did,hero:a.heroId}))};
test('GM only, known exact participant/hero pairs',()=>!cmd('preparedSave283',{draft:spec},'P1','h1').ok&&!cmd('preparedSave283',{draft:{...spec,people291:[{did:'P1',hero:'forged'}]}}).ok&&cmd('preparedSave283',{draft:spec}).ok);
let t=p().prepared283[0],tid=t.id;
test('unlaunched template never enters guest view',()=>!JSON.stringify(view('P1')).includes('SECRET')&&view('P1').checks285.length===0);
test('run is independent without fake geography, selected only',()=>cmd('preparedLaunch283',{template:tid,templateRev:t.rev}).ok&&p().preparedRuns283.length===1&&(!p().locations||p().locations.length===0));
let id=p().preparedRuns283[0].id;
const act=(did,k='look')=>view(did).checks285.find(z=>z.site===id)?.actions.find(a=>a.id===k);
test('only selected audience receives public label, no private text or step ID',()=>act('P1')?.cost===0&&act('P2')?.cost===0&&!act('P3')&&!JSON.stringify(view('P1')).includes('SECRET')&&!JSON.stringify(view('P1')).includes(hidden.id)&&!JSON.stringify(view('P3')).includes(id)&&!view('P3').publicScene287);
test('nonparticipant cannot request, guest cannot judge and direct secret denied',()=>!cmd('checkTry285',{site:id,action:'look',cost:0},'P3','h3').ok&&!cmd('checkTry285',{site:id,action:hidden.id,cost:0},'P1','h1').ok&&!cmd('checkJudge285',{site:id,attempt:'x',roll:9,success:true},'P1','h1').ok);
const g=setupPlayer(ids,actors[0],H),gd=g.H.D;g.r.masterBuild=291;guestTransport(g.H,g.r,actors[0]);gd.S.chars[0].res.ben=3;gd.save();
const gl=()=>gd.partyTest.local(g.r,false),gc=()=>gd.S.chars[0];
function queue(action){gd.partyGuestMessage(g.r,clone(view('P1')));assert(gd.partyTest.queue(g.r,gc(),{type:'checkTry285',site:id,action,expected:p().rev}));return clone(gl().out.at(-1).command);}
function deliver(c){const x=D.partyTest.hostCommand(r(),'P1',c);gd.partyGuestMessage(g.r,clone(D.partyTest.view(r(),'P1',[c.id],0)));return x;}
test('real queue accepts neutral look, shared free budget, replay idempotent',()=>{let c=queue('look');assert.equal(c.cost,0);assert(deliver(c).ok);assert(D.partyTest.hostCommand(r(),'P1',c).ok);return p().checkJournal285.length===1&&act('P2').cost===1&&gc().res.ben===3&&gl().out.length===0;});
let a=p().checkJournal285[0];
test('close with pending denied; GM decision reveals conditioned public action only to actor',()=>!cmd('preparedClose291',{run:id}).ok&&cmd('checkJudge285',{site:id,attempt:a.id,roll:9,step:hidden.id,success:true}).ok&&act('P1',later.id)?.cost===0&&!act('P2',later.id)&&!JSON.stringify(view('P1')).includes(hidden.name));
test('other member must pay after shared free look; no proof no debit',()=>!cmd('checkTry285',{site:id,action:'look',cost:0},'P2','h2').ok&&!cmd('checkTry285',{site:id,action:'look',cost:1},'P2','h2').ok);
test('public action individual free and actual outbox',()=>{let c=queue(later.id);assert.equal(c.cost,0);assert(deliver(c).ok);return cmd('checkJudge285',{site:id,attempt:p().checkJournal285.at(-1).id,roll:5,success:true}).ok&&gc().res.ben===3;});
test('template edits preserve instance config and audience',()=>cmd('preparedSave283',{template:tid,draft:{...spec,public287:'Другая сцена',checks291:{free:4,steps:[]}}}).ok&&p().preparedRuns283[0].checks291.free===1&&p().preparedRuns283[0].public287===spec.public287);
test('F5 restores checks and selected guest view, no geography',()=>{D.save();H=boot(H.store);D=H.D;D.load();return p().checkJournal285.length===2&&act('P1',later.id)?.state==='success'&&!act('P3');});
test('close denies further requests; second run resets its own budget',()=>cmd('preparedClose291',{run:id}).ok&&!act('P1')&&!cmd('checkTry285',{site:id,action:'look',cost:1},'P1','h1').ok&&cmd('preparedLaunch283',{template:tid,templateRev:2}).ok&&p().preparedRuns283.length===2&&view('P2').checks285[0].actions[0].cost===0);
test('UI uses guest action buttons and not private title',()=>{let h=D.geoTest282.heroHtml({p:view('P2'),r:{masterBuild:291},ready:true,c:gc(),site:'field'});return h.includes('checkTry285')&&h.includes('Другая сцена')&&!h.includes('SECRET');});
test('master editor includes compact check inputs and selection',()=>{const html=D.preparedTest283.editorHtml(r(),p().prepared283[0]);return html.includes('prep-check-enabled291')&&html.includes('prep-person-P1')&&html.includes('compact-grid285');});
console.log(n+' b291 scene checks passed');
