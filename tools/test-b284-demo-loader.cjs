'use strict';
// Exercise the ordinary loader declaration AND HTTP served authenticated demo
// loader prefix; actual server still has its original b281 asset allowlist.
// Not native browser boot. No gateway billing RPC, no live cloud or MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),readline=require('node:readline'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
function prefix(html,marker){
 const i=html.indexOf("var BUILD = '"),j=html.indexOf('var PATCHES =',i);assert(i>=0&&j>i);
 const window={SW_DEMO_REQUIRED:marker,addEventListener(){}},document={getElementById(){return null;}};
 const ctx=vm.createContext({window,document});vm.runInContext(html.slice(i,j),ctx);
 return {build:window.SW_BUILD,files:Array.from(ctx.CORE)};
}
(async()=>{
 let n=0;function check(x,f){assert.ok(f(),x);console.log('PASS '+x);n++;}
 const expected=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/var BUILD = '(\d+)'/)[1];
 const own=prefix(fs.readFileSync(path.join(root,'index.html'),'utf8'),false);
 check('ordinary loader current build includes separate local generator',()=>own.build===expected&&own.files.includes('generators.js'));
 const proc=spawn('python',['test_demo_runtime_driver.py','--property'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 try{
   const first=await line.next(),{origin,codes}=JSON.parse(first.value);
   const login=await fetch(origin+'/demo/enter',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code:codes[0]})});assert.equal(login.status,200);
   const cookie=login.headers.get('set-cookie').split(';')[0],request=async file=>fetch(origin+'/demo/'+file,{headers:{Cookie:cookie}});
   const resp=await request('app');assert.equal(resp.status,200);const html=await resp.text();
   check('actual demo page marks bootstrap before ordinary loader',()=>html.includes('SW_DEMO_REQUIRED')&&html.indexOf('SW_DEMO_REQUIRED')<html.indexOf("var BUILD = '"));
   const demo=prefix(html,true);
   check('explicit demo loader stays b281 and excludes new generator',()=>demo.build==='281'&&!demo.files.includes('generators.js')&&demo.files.length===own.files.length-1);
   const statuses=await Promise.all(demo.files.map(async f=>[f,(await request(f.replace(/^\.\//,'')+'?v=281-123')).status]));
   check('every actual b281 demo loader asset HTTP 200 on existing allowlist',()=>statuses.every(([f,s])=>s===200));
   const forbidden=await request('generators.js?v=281-123'),wrong=await request('party.js?v='+expected+'-123');
   check('frozen cloud asset restrictions and new-generator exclusion retained',()=>forbidden.status===404&&wrong.status===404);
 }finally{proc.stdin.end();}
 console.log(n+' b284 demo loader checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
