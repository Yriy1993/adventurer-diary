'use strict';
// Actual sw.js code with controlled CacheStorage/FetchEvent, no browser or network.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f));
const text=f=>read(f).toString('utf8');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const assets=[...text('sw.js').match(/var SHELL = \[([\s\S]*?)\];/)[1].matchAll(/['"]\.\/([^'"]+)['"]/g)].map(m=>m[1]);
const finance=['contract','finance','session','outbox','mock-provider','financial-guard','financial-demo','financial-fixtures','provisioning-wizard','provisioning-fixtures'].map(x=>'cloud/'+x+'.mjs');
assert(finance.every(x=>assets.includes(x)));
const build=text('index.html').match(/var BUILD = '(\d+)'/)?.[1];
assert(build&&Number(build)>=276&&(!process.env.SELFTEST_BUILD||build===process.env.SELFTEST_BUILD));
if(Number(build)>=284){assert(assets.includes('generators.js'));finance.push('generators.js');}
assert(text('sw.js').includes("var CACHE = 'swdeluxe"+build+"'"));
async function mock(scope){
  const origin=new URL(scope).origin, handlers={},storage=new Map(),addCalls=[];
  let offline=false,claimed=false;
  const url=v=>new URL(typeof v==='string'?v:v.url,scope).href;
  const fetch=async req=>{
    assert(!offline,'simulated offline');
    const u=url(req);assert(u.startsWith(scope));const f=new URL(u).pathname.slice(new URL(scope).pathname.length);
    return new Response(read(f||'index.html'),{status:200});
  };
  const makeCache=()=>{const entries=new Map();return {
    async add(v){const u=url(v);entries.set(u,await fetch(v));addCalls.push(u);},
    async put(v,response){entries.set(url(v),response);},
    async match(v,opt={}){const target=url(v),norm=x=>opt.ignoreSearch?x.split('?')[0]:x;for(const [k,r] of entries)if(norm(k)===norm(target))return r.clone();},
    async keys(){return [...entries.keys()].map(u=>({url:u}));},
    async delete(v){return entries.delete(url(v));}
  };};
  const caches={async open(k){if(!storage.has(k))storage.set(k,makeCache());return storage.get(k);},
    async keys(){return [...storage.keys()];},async delete(k){return storage.delete(k);}};
  const self={location:{origin},registration:{scope},clients:{async claim(){claimed=true;}},skipWaiting:async()=>{},
    addEventListener:(name,fn)=>handlers[name]=fn};
  vm.runInNewContext(text('sw.js'),{self,location:self.location,caches,fetch,URL,Response,Promise});
  const fire=async n=>{let p;handlers[n]({waitUntil:x=>p=x});await p;};
  await caches.open('swdeluxe'+(Number(build)-1));await fire('install');
  assert.equal(addCalls.length,assets.length);
  const c=await caches.open('swdeluxe'+build);await c.put('obsolete-demo.js',new Response('stale'));
  await fire('activate');
  assert.deepEqual(await caches.keys(),['swdeluxe'+build]);assert(claimed);assert.equal((await c.keys()).length,assets.length);
  offline=true;
  const request=async(f,mode)=>{
    let reply;handlers.fetch({request:{method:'GET',mode,url:url(f)},respondWith:p=>reply=p});
    assert(reply,'CACHE worker responds');return await reply;
  };
  const index=await request('index.html?fresh='+build,'navigate');
  assert.equal(hash(Buffer.from(await index.arrayBuffer())),hash(read('index.html')));
  for(const name of finance){
    const res=await request(name+'?v='+build,'cors');assert.equal(hash(Buffer.from(await res.arrayBuffer())),hash(read(name)));
  }
  console.log('PASS '+scope+' cache install/activate, exact ESM bytes and HTML while offline (controlled SW)');
}
(async()=>{await mock('https://fixture.invalid/');await mock('https://fixture.invalid/adventurer-diary/');})().catch(e=>{console.error(e);process.exitCode=1;});
