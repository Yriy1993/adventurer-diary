'use strict';
// Execute real service worker handlers against in-memory CacheStorage.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),origin='https://fixture.invalid',cacheMap=new Map(),events={};let count=0;
// Explicit candidate from CI or actual page version; independently check worker and smoke.
const BUILD=process.env.SELFTEST_BUILD||read('index.html').match(/var BUILD = '(\d+)'/)[1], OLD=String(Number(BUILD)-1);
const key=x=>new URL(typeof x==='string'?x:x.url,origin+'/').href.split('?')[0];
function cache(name){if(!cacheMap.has(name))cacheMap.set(name,new Map());const m=cacheMap.get(name);return {
  async add(f){const k=key(f),file=new URL(k).pathname.slice(1);m.set(k,new Response(fs.readFileSync(path.join(root,file))));},
  async match(f){const hit=m.get(key(f));return hit?.clone();},
  async put(f,r){m.set(key(f),r.clone());},async keys(){return [...m.keys()].map(url=>({url}));},async delete(f){return m.delete(key(f));}};}
const ctx=vm.createContext({URL,Response,location:{origin},self:{location:{origin},addEventListener:(n,fn)=>events[n]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async n=>cache(n),keys:async()=>[...cacheMap.keys()],delete:async n=>cacheMap.delete(n)},fetch:async()=>{throw Error('offline');}});
vm.runInContext(read('sw.js'),ctx);
function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
(async()=>{
  check('BUILD and CACHE current candidate consistent',read('index.html').includes("var BUILD = '"+BUILD+"'")&&ctx.CACHE==='swdeluxe'+BUILD&&read('tools/selftest.js').includes("SELFTEST_BUILD || '"+BUILD+"'"));
  const core=read('index.html').match(/var CORE = (\[[^\]]+\])/)[1];
  check('new module ordered before app6',core.indexOf("'cloud-connect.js'")<core.indexOf("'app6.js'"));
  check('all SW assets are real files and new module precached',ctx.SHELL.includes('./cloud-connect.js')&&ctx.SHELL.every(f=>fs.existsSync(path.join(root,f))));
  await cache('swdeluxe'+OLD).put('./index.html',new Response(read('index.html').replace("var BUILD = '"+BUILD+"'","var BUILD = '"+OLD+"'")));let done;events.install({waitUntil:p=>done=p});await done;
  events.activate({waitUntil:p=>done=p});await done;
  check('install/activation replace old simulated cache',!cacheMap.has('swdeluxe'+OLD)&&cacheMap.has('swdeluxe'+BUILD));
  let response;events.fetch({request:{method:'GET',url:origin+'/cloud-connect.js?v='+BUILD,mode:'same-origin'},respondWith:p=>response=p});
  const body=await (await response).text();
  check('offline fetch loads exact demo script bytes from cache',body===read('cloud-connect.js'));
  events.fetch({request:{method:'GET',url:origin+'/index.html?fresh=1',mode:'navigate'},respondWith:p=>response=p});
  check('offline page uses exact candidate shell',(await (await response).text())===read('index.html'));
  console.log(count+' b'+BUILD+' simulated service-worker checks passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
