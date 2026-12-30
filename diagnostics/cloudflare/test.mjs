import { Miniflare } from 'miniflare';
import assert from 'node:assert/strict';
const opts={modules:true, scriptPath:'worker-do.js',compatibilityDate:'2025-12-01',bindings:{DIAG_KEY:'local-test-key-123'},durableObjects:{DIAG_ROOM:{className:'DiagnosticRoom',useSQLite:true}},durableObjectsPersist:'./test-storage'};
let mf=new Miniflare(opts);
const key='Bearer local-test-key-123', room=crypto.randomUUID(), op=crypto.randomUUID();
async function request(path,data,auth=key){const res=await mf.dispatchFetch('https://test.local'+path,{method:data?'POST':'GET',headers:{authorization:auth,'content-type':'application/json'},body:data?JSON.stringify(data):undefined});return [res.status,await res.json()]}
const page=await mf.dispatchFetch('https://test.local/');assert.equal(page.status,200);assert.match(await page.text(),/Тест 1 минута/);assert.equal((await request('/ping',null,'bad'))[0],401);assert.equal((await request('/ping'))[1].ok,true);
assert.equal((await request('/event',{seq:3,kind:'test'}))[1].seq,3); assert.equal((await request('/event',{seq:3,kind:'bad'}))[0],400);
const u=await mf.dispatchFetch('https://test.local/ws',{headers:{upgrade:'websocket','sec-websocket-protocol':'diag-v1, key.local-test-key-123'}});assert.equal(u.status,101);const ws=u.webSocket;ws.accept();const recv=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('timeout')),3000);ws.addEventListener('message',e=>{clearTimeout(t);resolve(JSON.parse(e.data))})});ws.send(JSON.stringify({seq:1}));assert.deepEqual(await recv,{seq:1,ok:true});const closed=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error("close timeout")),3000); ws.addEventListener("close",()=>{clearTimeout(t);resolve()});});ws.close();await closed;
const state='/state?room='+room, apply='/apply?room='+room;
assert.equal((await request(state))[1].state.tokens,0);
const both=await Promise.all([request(apply,{op}),request(apply,{op})]);assert.deepEqual(both.map(x=>x[1].duplicate).sort(),[false,true]);assert.equal((await request(state))[1].state.tokens,1);
const another=crypto.randomUUID();assert.equal((await request(apply,{op:another}))[1].state.tokens,2);
assert.equal((await request(apply,{op}))[1].receipt,1);
await mf.dispose();mf=new Miniflare(opts);assert.equal((await request(state))[1].state.tokens,2);assert.equal((await request(apply,{op}))[1].duplicate,true);await mf.dispose();
console.log('PASS: page, auth, HTTP GET/POST+validation, WS echo, SQLite shared state, concurrent dedup, receipt, physical restart persistence');
