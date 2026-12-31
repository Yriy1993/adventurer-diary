// Optional local Chromium check, only the isolated ESM layer. No network services.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const modules=new Set(['contract.mjs','outbox.mjs']);
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>CLOUD-01 test</title>');return;}
  const file=req.url?.slice(1);
  if(!modules.has(file)){res.writeHead(404).end();return;}
  try{res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(new URL(file,import.meta.url)));}catch{res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  const context=await browser.newContext();
  const url='http://127.0.0.1:'+server.address().port+'/';
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  const page=await context.newPage();await page.goto(url);
  const scope={providerId:'test',accountRef:'synthetic',campaignId:'c1',actorId:'u1'};
  const first=await page.evaluate(async scope=>{
    const {makeOperation}=await import('/contract.mjs'),{DurableOutbox}=await import('/outbox.mjs');
    const q=new DurableOutbox(localStorage,scope);
    const op=makeOperation({scope,epoch:'e1',baseRevision:0,kind:'test.increment',payload:{amount:1}});
    q.enqueue(op);return op;
  },scope);
  await page.reload();
  const second=await page.evaluate(async scope=>{
    const {DurableOutbox}=await import('/outbox.mjs');
    const q=new DurableOutbox(localStorage,scope);const op=q.pending()[0].op;
    q.acknowledge({protocol:1,scope,operationId:op.id,operationEpoch:op.epoch,status:'applied',reason:null,epoch:op.epoch,revision:1});
    return op;
  },scope);
  assert.deepEqual(first,second);
  await page.reload();
  const last=await page.evaluate(async scope=>{
    const {DurableOutbox}=await import('/outbox.mjs');const q=new DurableOutbox(localStorage,scope);
    return {pending:q.pending().length,rows:q.all()};
  },scope);
  assert.equal(last.pending,0);assert.equal(last.rows[0].receipt.operationId,first.id);assert.equal(last.rows[0].receipt.status,'applied');
  console.log('PASS: Chromium localStorage F5, operation identity and durable synthetic receipt (three loads)');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
