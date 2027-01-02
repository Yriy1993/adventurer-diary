/* Browser-native 07C1 treasury page codec. Same 768-byte/page, 16 pages,
   <=4/page batch and 12 KiB generation. Treasury does not need compression;
   reject compressed/other domain envelopes until 07C2. */
import {canonical,copy,operation,equalScope,natural,CloudError} from './contract.mjs';
export const PAGE_BYTES=768,MAX_PAGES=16,MAX_VIEW_BYTES=PAGE_BYTES*MAX_PAGES,TTL=60;
const fail=(msg)=>{throw new CloudError('invalid',msg);};
const bytes=x=>new TextEncoder().encode(x);
const hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join('');
export const sha=async b=>hex(await crypto.subtle.digest('SHA-256',b));
export const fingerprint=async x=>sha(bytes(canonical(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))));
const b64=b=>btoa(String.fromCharCode(...b));
function unb64(s){if(typeof s!=='string'||s.length>1024)fail('page length');let raw;try{raw=Uint8Array.from(atob(s),x=>x.charCodeAt(0));}catch{fail('base64');}if(b64(raw)!==s)fail('base64 canonical');return raw;}
export function manifest(m){
 if(!m||Object.keys(m).sort().join(',')!=='bytes,expiresAt,generation,pages,seq,sha256'||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX_VIEW_BYTES||m.pages!==Math.ceil(m.bytes/PAGE_BYTES)||!Number.isSafeInteger(m.seq)||m.seq<1||m.seq>32||!Number.isSafeInteger(m.expiresAt)||m.expiresAt<0||typeof m.generation!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(m.generation)||!/^([a-f0-9]{64})$/.test(m.sha256))fail('manifest');return copy(m);
}
export async function planPagedFinish(finish,claim,{seq=1,expiresAt=claim.claimAt+TTL}={}){
 if(!Number.isSafeInteger(seq)||seq<1||seq>32||!Number.isSafeInteger(expiresAt)||expiresAt<=claim.claimAt)fail('generation');
 const q=finish.payload,common={actorId:q.actorId,operationId:q.operationId,fingerprint:q.fingerprint,claimId:q.claimId},manifests=[],stage=[],discard=[];
 for(const {actorId,view} of q.views){
  const raw=bytes(canonical(view));if(!raw.length||raw.length>MAX_VIEW_BYTES)fail('view size');
  const generation='g:'+await fingerprint([q.claimId,actorId,seq]),m=manifest({generation,seq,expiresAt,bytes:raw.length,pages:Math.ceil(raw.length/PAGE_BYTES),sha256:await sha(raw)});
  manifests.push({actorId,manifest:m});
  for(let i=0;i<m.pages;i+=4){const pages=Array.from({length:Math.min(4,m.pages-i)},(_,n)=>({index:i+n,chunk:b64(raw.subarray((i+n)*PAGE_BYTES,(i+n+1)*PAGE_BYTES))}));stage.push(operation({...finish,id:'page:'+generation.slice(2,34)+':'+i+':'+pages.length,kind:'game.stage',payload:{...common,recipient:actorId,manifest:m,pages}}));}
  discard.push(operation({...finish,id:'discard:'+generation.slice(2,34),kind:'game.discard',payload:{...common,recipient:actorId,manifest:m}}));
 }
 return {stage,discard,finish:operation({...finish,payload:{...common,result:q.result,manifests}}),manifests};
}
export class PageAssembler{
 constructor(s,scope,epoch){if(!equalScope(s.scope,scope)||s.epoch!==epoch||s.state?.mode!=='synthetic-game-fixture')fail('snapshot scope');natural(s.revision);natural(s.eventCursor);this.s=copy(s);this.m=manifest(s.state.partyManifest);this.parts=new Map();this.failed=false;}
 addBatch(b){
  if(this.failed)fail('failed generation');
  try{
   if(b?.type!=='game-pages'||!equalScope(b.scope,this.s.scope)||b.epoch!==this.s.epoch||b.revision!==this.s.revision||b.eventCursor!==this.s.eventCursor||canonical(manifest(b.manifest))!==canonical(this.m)||!Array.isArray(b.pages)||b.pages.length<1||b.pages.length>4)fail('batch scope');
   for(const p of b.pages){if(!p||Object.keys(p).sort().join(',')!=='chunk,index'||!Number.isSafeInteger(p.index)||p.index<0||p.index>=this.m.pages)fail('page index');const raw=unb64(p.chunk),n=p.index===this.m.pages-1?this.m.bytes-PAGE_BYTES*p.index:PAGE_BYTES;if(raw.length!==n)fail('page length');const old=this.parts.get(p.index);if(old&&b64(old)!==p.chunk)fail('duplicate conflict');this.parts.set(p.index,raw);}
  }catch(e){this.failed=true;this.parts.clear();throw e;}
 }
 async complete(){
  if(this.failed||this.parts.size!==this.m.pages)fail('incomplete');
  const raw=new Uint8Array(this.m.bytes);for(let i=0;i<this.m.pages;i++)raw.set(this.parts.get(i),i*PAGE_BYTES);
  if(await sha(raw)!==this.m.sha256){this.failed=true;this.parts.clear();fail('integrity');}
  const v=copy(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));if(v?.type!=='view'||v.format)fail('unsupported projection');
  return {...this.s,state:{mode:'synthetic-game-fixture',party:v}};
 }
}
