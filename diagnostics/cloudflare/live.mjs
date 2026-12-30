import {performance} from 'node:perf_hooks';
const base='https://adventurer-cloud-test.volhve741.workers.dev',key=process.env.DIAG_KEY;
if (!key) throw Error('Set DIAG_KEY in environment (diagnostic-only code)');
const stats={get:[],post:[],handshake:[],echo:[]},fail={get:0,post:0,handshake:0,echo:0};
let colo;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(path,s,data){const start=performance.now();try{const r=await fetch(base+path,{method:data?'POST':'GET',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(8000)});const j=await r.json();if(!r.ok||!j.ok)throw Error(r.status+' '+JSON.stringify(j));if(data&&j.seq!==data.seq)throw Error('echo mismatch');if(j.colo)colo=j.colo;stats[s].push(performance.now()-start);}catch(e){fail[s]++;console.log(s,e.message)}}
let seq=0,ws;
async function connect(){let start=performance.now();try{ws=new WebSocket(base.replace('https','wss')+'/ws',['diag-v1','key.'+key]);await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('handshake timeout')),8000);ws.addEventListener('open',()=>{clearTimeout(t);resolve()},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);reject(Error('WS error'))},{once:true})});stats.handshake.push(performance.now()-start);return true;}catch(e){fail.handshake++;console.log(e.message);try{ws.close()}catch{}return false}}
async function echo(){let start=performance.now(),id=++seq;try{if(ws.readyState!==1)throw Error('closed');await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('timeout')),6000);ws.addEventListener('message',e=>{clearTimeout(t);if(JSON.parse(e.data).seq===id)res();else rej(Error('invalid echo'))},{once:true});ws.send(JSON.stringify({seq:id}));});stats.echo.push(performance.now()-start)}catch(e){fail.echo++;console.log('ws echo',e.message)}}
const root=await fetch(base,{signal:AbortSignal.timeout(8000)});console.log('root status',root.status,'Russian UI',(await root.text()).includes('Проверка Cloudflare'));
const start=performance.now();let up=await connect(),forced=0,unexpected=0;
for(let i=0;i<20;i++){if(i===10&&up){ws.close();up=await connect();forced++}if(up&&ws.readyState!==1){unexpected++;up=await connect()}const jobs=[get('/ping','get')];if(i%2===0)jobs.push(get('/event','post',{seq:++seq,kind:'test',payload:'synthetic-event'}));if(up)jobs.push(echo());await Promise.all(jobs);await sleep(Math.max(0,start+(i+1)*3000-performance.now()));}
if(ws)ws.close();function summary(arr){arr.sort((a,b)=>a-b);const n=arr.length;return n?{n,min:Math.round(arr[0]),avg:Math.round(arr.reduce((a,b)=>a+b)/n),median:Math.round((arr[(n-1)>>1]+arr[n>>1])/2),max:Math.round(arr[n-1])}:{n}}
console.log(JSON.stringify({colo,elapsed:Math.round((performance.now()-start)/1000),stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,summary(v)])),fail,forced,unexpected},null,2));
