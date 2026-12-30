const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,64}$/.test(x);
export default {async fetch(r,e){
 const u=new URL(r.url), p=u.pathname;
 if(p==='/'&&r.method==='GET')return new Response(PAGE,{headers:{...headers,'content-type':'text/html;charset=utf-8','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
 if(p==='/favicon.ico')return new Response(null,{status:204});
 if(!e.DIAG_KEY)return json({error:'Диагностика ещё не настроена'},503);
 const ws=p==='/ws';
 if(ws?!r.headers.get('sec-websocket-protocol')?.split(',').map(s=>s.trim()).includes('key.'+e.DIAG_KEY):r.headers.get('authorization')!=='Bearer '+e.DIAG_KEY)return json({error:'Неверный код'},401);
 if(p==='/ping'&&r.method==='GET')return json({ok:true,at:Date.now(),colo:r.cf?.colo??'local'});
 if(ws&&r.headers.get('upgrade')?.toLowerCase()==='websocket'){
  const [client,server]=Object.values(new WebSocketPair());server.accept();let n=0;
  server.addEventListener('message',ev=>{if(typeof ev.data!=='string'||ev.data.length>1024||++n>220){server.close(1008,'limit');return;}try{const b=JSON.parse(ev.data);if(!Number.isSafeInteger(b.seq))throw Error();server.send(JSON.stringify({seq:b.seq,ok:true}));}catch{server.close(1008,'invalid');}});
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'diag-v1'}});
 }
 if(p==='/event'&&r.method==='POST'){let b;try{b=await small(r);}catch{return json({error:'invalid'},400);}return Number.isSafeInteger(b.seq)&&b.kind==='test'?json({ok:true,seq:b.seq,kind:b.kind}):json({error:'invalid'},400);}
 if((p==='/state'&&r.method==='GET')||(p==='/apply'&&r.method==='POST')){
  if(!e.DIAG_ROOM)return json({error:'SQLite DO не подключён'},503);
  const room=u.searchParams.get('room');if(!id(room))return json({error:'invalid room'},400);
  let op=null;if(p==='/apply'){try{op=(await small(r)).op;}catch{return json({error:'invalid'},400);}if(!id(op))return json({error:'invalid op'},400);}
  return e.DIAG_ROOM.get(e.DIAG_ROOM.idFromName(room)).fetch('https://diag.internal'+p,{method:r.method,body:op?JSON.stringify({op}):undefined});
 }
 return json({error:'not found'},404);
}};
async function small(r){const reader=r.body?.getReader();if(!reader)throw Error();let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();throw Error();}parts.push(value);}}finally{reader.releaseLock();}const a=new Uint8Array(size);let offset=0;for(const b of parts){a.set(b,offset);offset+=b.length;}return JSON.parse(new TextDecoder().decode(a));}
const PAGE=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Блокнот приключенца · Cloudflare</title><style>
*{box-sizing:border-box}body{margin:0;background:#101827;color:#e5edf8;font:16px system-ui}main{max-width:740px;margin:auto;padding:16px}section{background:#1b293c;border:1px solid #354760;border-radius:12px;padding:14px;margin:12px 0}h1{font-size:25px}h2{font-size:19px;margin-top:0}label{display:block;color:#bbcce0;margin:8px 0}input,select,button,textarea{font:inherit;border:1px solid #526882;border-radius:8px;padding:11px;color:inherit;background:#101827;max-width:100%}input,select,textarea{width:100%}button{background:#294f79;margin:4px 3px 4px 0;cursor:pointer}button:disabled{opacity:.5}textarea{min-height:180px}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#bbcce0}#status{color:#a7e8ba}details{margin-top:8px}</style>
<main><h1>Проверка Cloudflare</h1><p>Блокнот приключенца · Тестовый сервер. Только вымышленные данные. Запросы начинаются после нажатия кнопки.</p>
<section><label>Код диагностики<input id="key" type="password" autocomplete="off"></label><label>Условия<select id="net"><option>ПК, неизвестно</option><option>ПК без VPN</option><option>ПК с VPN</option><option>Телефон Wi-Fi без VPN</option><option>Телефон Wi-Fi с VPN</option><option>Телефон мобильный без VPN</option><option>Телефон мобильный с VPN</option></select></label><button id="short">Тест 1 минута</button><button id="long">Тест 6 минут</button><button id="stop" disabled>Остановить</button><p id="status">Готов к запуску.</p><pre id="stats"></pre><small>Один принудительный разрыв посередине — проверка переподключения; не считается аварией. Не закрывайте страницу и не сворачивайте браузер.</small></section>
<section><h2>SQLite: тест общей кампании</h2><label>Код тестовой комнаты (одинаковый на двух устройствах)<input id="room"></label><button id="read">Читать</button><button id="apply">Добавить 1 жетон</button><button id="repeat">Повторить операцию</button><pre id="storage">Данные ещё не запрошены.</pre><small>После F5 снова введите код диагностики, нажмите «Читать». Код комнаты сохраняется в этой вкладке.</small></section>
<section><h2>Итоговый отчёт</h2><button id="copy">Скопировать</button><textarea id="report" readonly></textarea></section></main>
<script>
const $=id=>document.getElementById(id);const uuid=()=>crypto.randomUUID();let active=null, room=sessionStorage.room||uuid(), last=sessionStorage.last||'', storageLog=[];$('room').value=room;
function sample(){return{ok:[],fail:0}}
function line(name,s){let a=s.ok.slice().sort((x,y)=>x-y),n=a.length,f=x=>Math.round(x);return name+': '+n+' OK / '+s.fail+' ошибок; '+(n?'мин '+f(a[0])+' / ср '+f(a.reduce((s,v)=>s+v,0)/n)+' / мед '+f((a[(n-1)>>1]+a[n>>1])/2)+' / макс '+f(a[n-1])+' мс':'нет данных')}
function render(r){if(!r)return;const d=Math.min(r.duration,Math.round((performance.now()-r.start)/1000)),connected=r.openMs+(r.connectedAt?performance.now()-r.connectedAt:0);const s=[r.label+' | '+r.date,'Прошло '+d+' / '+r.duration+' с',line('HTTP GET',r.get),line('HTTP событие',r.post),line('WS подключение',r.hand),line('WS эхо',r.echo),'WS время на связи: '+Math.round(connected/1000)+' с; принудительных разрывов '+r.forced+', неожиданных '+r.lost+', переподключений '+r.reconnect, 'ЦОД: '+(r.colo||'—'), 'Причины: '+(r.errors.join('; ')||'—')].join('\\n');$('stats').textContent=s;$('report').value=s+'\\nSQLite:\\n'+storageLog.join('\\n')}
async function req(path,body,key,signal){let o={headers:{authorization:'Bearer '+key},cache:'no-store',signal:signal||AbortSignal.timeout(6000)};if(body){o.method='POST';o.headers['content-type']='application/json';o.body=JSON.stringify(body);}const res=await fetch(path,o),j=await res.json();if(!res.ok)throw Error(res.status+' '+(j.error||''));return j;}
function err(r,e){if(r.errors.length<8)r.errors.push(String(e.message||e).slice(0,100))}
async function http(r,post){const s=post?r.post:r.get;if(r.busy[post])return;r.busy[post]=true;const start=performance.now(),seq=++r.seq;try{const j=await req(post?'/event':'/ping',post?{seq,kind:'test',payload:'synthetic-event'}:null,r.key,AbortSignal.any([r.abort.signal,AbortSignal.timeout(6000)]));if(!j.ok||post&&j.seq!==seq)throw Error('echo mismatch');s.ok.push(performance.now()-start);if(j.colo)r.colo=j.colo;}catch(e){if(!r.done){s.fail++;err(r,e)}}finally{r.busy[post]=false;render(r)}}
function connect(r){if(r.done||r.socket)return;const t=performance.now();let w;try{w=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws',['diag-v1','key.'+r.key]);}catch(e){r.hand.fail++;err(r,e);return;}r.socket=w;let opened=false,forced=false;const ht=setTimeout(()=>{if(!opened)w.close()},6000);w.onopen=()=>{clearTimeout(ht);opened=true;r.hand.ok.push(performance.now()-t);if(r.opened++)r.reconnect++;r.connectedAt=performance.now();render(r)};w.onmessage=e=>{try{const b=JSON.parse(e.data),p=r.pending;if(p&&p.seq===b.seq&&b.ok){clearTimeout(p.timer);r.echo.ok.push(performance.now()-p.at);r.pending=null;render(r)}}catch{}};w.onclose=()=>{clearTimeout(ht);if(r.connectedAt){r.openMs+=performance.now()-r.connectedAt;r.connectedAt=0}if(r.pending){clearTimeout(r.pending.timer);r.pending=null;if(!r.done)r.echo.fail++}if(!r.done){if(!opened){r.hand.fail++;err(r,'WS handshake failed')}else if(!forced)r.lost++;}r.socket=null;render(r);};r.force=()=>{forced=true;r.forced++;w.close(1000,'test reconnect')}}
function tick(r){if(r.done)return;let elapsed=(performance.now()-r.start)/1000;if(elapsed>=r.duration){finish(r);return}http(r,false);if(r.ticks++%2===0)http(r,true);if(r.socket?.readyState===1){if(!r.forced&&elapsed>=r.duration/2&&!r.pending){r.force()}else if(!r.pending){let seq=++r.seq;let p={seq,at:performance.now()};r.pending=p;p.timer=setTimeout(()=>{if(r.pending===p){r.pending=null;r.echo.fail++;err(r,'WS timeout');r.socket?.close();render(r)}},6000);r.socket.send(JSON.stringify({seq,kind:'test'}))}}else if(!r.socket)connect(r);render(r)}
function finish(r){if(r.done)return;r.done=true;clearInterval(r.timer);r.abort.abort();if(r.connectedAt){r.openMs+=performance.now()-r.connectedAt;r.connectedAt=0}if(r.pending){clearTimeout(r.pending.timer);r.pending=null;r.echo.fail++}r.socket?.close();$('short').disabled=$('long').disabled=false;$('stop').disabled=true;$('status').textContent='Тест завершён.';render(r)}
function start(duration){if(active&&!active.done)return;const key=$('key').value.trim();if(!/^[a-zA-Z0-9_-]{8,80}$/.test(key)){ $('status').textContent='Введите код диагностики.';return;}let r=active={key,duration,label:$('net').value,date:new Date().toISOString(),start:performance.now(),abort:new AbortController(),get:sample(),post:sample(),hand:sample(),echo:sample(),seq:0,ticks:0,busy:{},errors:[],forced:0,lost:0,reconnect:0,opened:0,openMs:0,connectedAt:0};$('short').disabled=$('long').disabled=true;$('stop').disabled=false;$('status').textContent='Тест выполняется…';tick(r);r.timer=setInterval(()=>tick(r),3000)}
$('short').onclick=()=>start(60);$('long').onclick=()=>start(360);$('stop').onclick=()=>active&&finish(active);
async function state(action){const buttons=['read','apply','repeat'].map($);buttons.forEach(b=>b.disabled=true);try{const newRoom=$('room').value.trim();if(newRoom!==room){room=newRoom;last='';sessionStorage.last=''}sessionStorage.room=room;if(action==='apply'){last=uuid();sessionStorage.last=last}if(action==='repeat'&&!last)throw Error('Сначала добавьте жетон');let j=await req((action==='read'?'/state':'/apply')+'?room='+encodeURIComponent(room),action==='read'?null:{op:last},$('key').value.trim());$('storage').textContent=JSON.stringify(j,null,2);storageLog.push(action+': '+JSON.stringify(j));}catch(e){$('storage').textContent=String(e);storageLog.push(action+': '+e.message)}finally{buttons.forEach(b=>b.disabled=false);if(active)render(active);else $('report').value='SQLite:\\n'+storageLog.join('\\n')}}
$('read').onclick=()=>state('read');$('apply').onclick=()=>state('apply');$('repeat').onclick=()=>state('repeat');$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('report').value);$('copy').textContent='Скопировано'}catch{$('report').select();document.execCommand('copy')}};addEventListener('pagehide',()=>{if(active&&!active.done)finish(active)});
</script>`;
export class DiagnosticRoom {
 constructor(ctx){this.ctx=ctx;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS ops (id TEXT PRIMARY KEY, receipt INTEGER NOT NULL)');}
 async fetch(r){
 const p=new URL(r.url).pathname;
 const count=()=>Number(this.sql.exec('SELECT COUNT(*) AS n FROM ops').one().n);
 if(p==='/state')return Response.json({state:{tokens:count()},backend:'sqlite'},{headers:{'cache-control':'no-store'}});
 if(p!=='/apply'||r.method!=='POST')return new Response(null,{status:404});
 const {op}=await r.json();if(typeof op!=='string'||!/^[a-zA-Z0-9_-]{16,64}$/.test(op))return new Response(null,{status:400});
 return this.ctx.storage.transactionSync(()=>{const old=this.sql.exec('SELECT receipt FROM ops WHERE id=?',op).toArray()[0],n=count();
 if(old)return Response.json({duplicate:true,receipt:old.receipt,state:{tokens:n},backend:'sqlite'});
 if(n>=64)return Response.json({error:'room limit'},{status:409});
 this.sql.exec('INSERT INTO ops VALUES (?,?)',op,n+1);
 return Response.json({duplicate:false,receipt:n+1,state:{tokens:n+1},backend:'sqlite'});
 });
 }
}
