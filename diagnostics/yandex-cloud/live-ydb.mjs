import assert from 'node:assert/strict';
const base=process.env.TARGET_URL?.replace(/\/$/,''),key=process.env.DIAG_KEY,room=crypto.randomUUID(), op=crypto.randomUUID(), op2=crypto.randomUUID();
if (!base || !key || !/^https:\/\/(?:[a-z0-9-]+\.)+apigw\.yandexcloud\.net$/.test(base)) throw Error('Set TARGET_URL (Yandex Gateway HTTPS URL) and DIAG_KEY in environment');
async function request(path,data,client){const t=performance.now();const res=await fetch(base+path+'?room='+room,{method:data?'POST':'GET',headers:{authorization:'Bearer '+key,'content-type':'application/json','cache-control':'no-store','x-test-client':client},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)});const j=await res.json();console.log(client,res.status,Math.round(performance.now()-t)+'ms',JSON.stringify(j));assert.equal(res.status,200);return j}
assert.equal((await request('/state',null,'A')).state.tokens,0);
const both=await Promise.all([request('/apply',{op},'A'),request('/apply',{op},'B')]);assert.deepEqual(both.map(x=>x.duplicate).sort(),[false,true]);
assert.equal((await request('/state',null,'B')).state.tokens,1);
assert.equal((await request('/apply',{op:op2},'B')).state.tokens,2);
assert.equal((await request('/apply',{op},'A')).receipt,1);
assert.equal((await request('/state',null,'A-reconnected')).state.tokens,2);
console.log('PASS 7 HTTP YDB calls: concurrent dedup, receipt, two clients, fresh read');
