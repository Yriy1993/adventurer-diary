'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../net.js'),'utf8'),start=src.indexOf('  var partyRx='),end=src.indexOf('  /* b164:',start);assert.ok(start>=0&&end>start);
const a=src.indexOf('  function battleAuthorized('),b=src.indexOf('  function battleSend(',a);const code=src.slice(start,end)+src.slice(a,b);
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const room={id:'r',roomId:'r',masterDid:'GM',players:[{did:'P'}]};
function profile(did,role){let serial=0,send=[],received=[],allowed=true;const c={console,TextDecoder,Date,SW:{partyHostMessage:(r,p,m)=>received.push({r:r.id,p,m}),partyGuestMessage:(r,m)=>received.push({r:r.roomId,m})},onl:{active:true,role,sid:1},
 deviceId:()=>did,onlConnected:()=>true,onlCampaignHostRoom:()=>room,battleRoom:()=>room,onlPeer:id=>({did:id,status:allowed?'open':'off',kicked:!allowed}),uid:()=>String(++serial),onlU8:s=>Buffer.from(s),onlB64:b=>Buffer.from(b).toString('base64'),onlUnb64:s=>Buffer.from(s,'base64'),onlSendOne:(t,to,p)=>{send.push({t,to,from:did,text:p.text});return Promise.resolve(true);}};
 vm.createContext(c);vm.runInContext(code,c);return {c,send,received,allowed:x=>allowed=x,receive(m){c.partyWireReceive({did:m.from,status:allowed?'open':'off',kicked:!allowed},m,role==='host');}};}
(async()=>{const G=profile('P','guest'),H=profile('GM','host');const msg={type:'cmd',command:{id:'unique',type:'deposit',bundle:{text:'предмет'.repeat(2500)}}};
check('guest portable item fragments safely within packet text maximum',await G.c.partyWireSend('GM',msg)&&G.send.length>1&&G.send.every(x=>x.text.length<2000));
G.send.slice().reverse().forEach((m,i)=>{if(i===0)H.receive(m);H.receive(m);});check('host assembles out-of-order chunks and duplicate chunk',H.received.length===1&&JSON.stringify(H.received[0].m)===JSON.stringify(msg));
const rogue=profile('wrong','guest');await rogue.c.partyWireSend('GM',msg);rogue.send.forEach(m=>H.receive(m));check('non-member commands rejected by live authorization gate',H.received.length===1);
H.allowed(false);G.send.forEach(m=>H.receive(m));check('kicked/offline peer rejected',H.received.length===1);H.allowed(true);
const wrongRoom=G.send.map(m=>({...m,text:JSON.stringify({...JSON.parse(m.text),roomId:'elsewhere'})}));wrongRoom.forEach(m=>H.receive(m));check('wrong campaign packets ignored',H.received.length===1);
const out={type:'view',rev:7,text:'склад'.repeat(1700)};check('host uses same bounded path for per-member view',await H.c.partyWireSend('P',out)&&H.send.length>1);
H.send.forEach(m=>G.receive({...m,from:'wrong'}));check('guest never accepts another sender as master',G.received.length===0);H.send.slice().reverse().forEach(m=>G.receive(m));check('guest reassembles view from authenticated host',G.received.length===1&&JSON.stringify(G.received[0].m)===JSON.stringify(out));
const bad=G.send[0];H.receive(bad);const v=JSON.parse(bad.text);H.receive({...bad,text:JSON.stringify({...v,part:'A'+v.part.slice(1)})});G.send.slice(1).forEach(m=>H.receive(m));check('conflicting duplicate cannot assemble corrupted request',H.received.length===1);
check('oversized message rejected before network writes',!await G.c.partyWireSend('GM',{x:'x'.repeat(300000)}));
console.log(count+' party wire checks passed');})().catch(e=>{console.error(e);process.exitCode=1;});
