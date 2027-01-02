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
const SECTION_BYTES=12288,SECTION_NAMES=['core','stock0','stock1','journal'],KEYS=['holds','log','receipts','requests','reserved'];
const textBytes=x=>bytes(canonical(x));
function codecOK(codec){if(!codec||typeof codec.deflate!=='function'||typeof codec.Inflate!=='function')fail('pako unavailable');return codec;}
export async function encodeSections(view,codec){
 codecOK(codec);const v=copy(view),stock=v.storages,journal=Object.fromEntries(KEYS.map(k=>[k,v[k]]));for(const k of ['storages',...KEYS])delete v[k];
 if(!Array.isArray(stock)||stock.length>30)fail('stock section');let group=[],groups=[];for(const st of stock){if(textBytes([st]).length>SECTION_BYTES)fail('stock record');if(group.length&&textBytes([...group,st]).length>SECTION_BYTES){groups.push(group);group=[];}group.push(st);}groups.push(group);if(groups.length>2)fail('section cap');
 const result=[];for(const [name,value] of [['core',v],...groups.map((g,i)=>['stock'+i,g]),['journal',journal]]){const raw=textBytes(value);if(!raw.length||raw.length>SECTION_BYTES)fail('section cap');const packed=codec.deflate(raw,{level:6});if(packed.length>SECTION_BYTES)fail('compressed cap');result.push({name,bytes:raw.length,sha256:await sha(raw),data:b64(packed)});}
 return {format:'party-sections-v1',sections:result};
}
export async function decodeSections(packet,codec){
 codecOK(codec);if(packet?.format!=='party-sections-v1'||Object.keys(packet).sort().join(',')!=='format,sections'||!Array.isArray(packet.sections)||packet.sections.length<3||packet.sections.length>4)fail('section packet');const parts={},seen=new Set();let total=0;
 for(const x of packet.sections){if(!x||Object.keys(x).sort().join(',')!=='bytes,data,name,sha256'||!SECTION_NAMES.includes(x.name)||seen.has(x.name)||!Number.isInteger(x.bytes)||x.bytes<1||x.bytes>SECTION_BYTES||typeof x.data!=='string'||x.data.length>16384||!/^[a-f0-9]{64}$/.test(x.sha256))fail('section fields');seen.add(x.name);const input=Uint8Array.from(atob(x.data),c=>c.charCodeAt(0));if(b64(input)!==x.data)fail('compressed base64');
 const infl=new codec.Inflate({chunkSize:1024});let length=0;const chunks=[];infl.onData=chunk=>{length+=chunk.length;if(length>x.bytes||length>SECTION_BYTES)fail('inflate cap');chunks.push(chunk);};if(!infl.push(input,true)||infl.err||!infl.ended||infl.strm?.avail_in!==0||length!==x.bytes)fail('inflate integrity');const raw=new Uint8Array(length);let off=0;for(const c of chunks){raw.set(c,off);off+=c.length;}if(await sha(raw)!==x.sha256)fail('section sha');total+=length;parts[x.name]=copy(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));}
 if(total>4*SECTION_BYTES||!parts.core||typeof parts.core!=='object'||Array.isArray(parts.core)||!Array.isArray(parts.stock0)||parts.stock1&&!Array.isArray(parts.stock1)||!parts.journal||typeof parts.journal!=='object'||Array.isArray(parts.journal)||Object.keys(parts.journal).sort().join(',')!==KEYS.join(',')||['storages',...KEYS].some(k=>Object.hasOwn(parts.core,k)))fail('scope split');return copy({...parts.core,storages:parts.stock0.concat(parts.stock1||[]),...parts.journal});
}
function unb64(s){if(typeof s!=='string'||s.length>1024)fail('page length');let raw;try{raw=Uint8Array.from(atob(s),x=>x.charCodeAt(0));}catch{fail('base64');}if(b64(raw)!==s)fail('base64 canonical');return raw;}
export function manifest(m){
 if(!m||Object.keys(m).sort().join(',')!=='bytes,expiresAt,generation,pages,seq,sha256'||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX_VIEW_BYTES||m.pages!==Math.ceil(m.bytes/PAGE_BYTES)||!Number.isSafeInteger(m.seq)||m.seq<1||m.seq>32||!Number.isSafeInteger(m.expiresAt)||m.expiresAt<0||typeof m.generation!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(m.generation)||!/^([a-f0-9]{64})$/.test(m.sha256))fail('manifest');return copy(m);
}
export async function planPagedFinish(finish,claim,{seq=1,expiresAt=claim.claimAt+TTL,codec=null}={}){
 if(!Number.isSafeInteger(seq)||seq<1||seq>32||!Number.isSafeInteger(expiresAt)||expiresAt<=claim.claimAt)fail('generation');
 const q=finish.payload,common={actorId:q.actorId,operationId:q.operationId,fingerprint:q.fingerprint,claimId:q.claimId},manifests=[],stage=[],discard=[];
 for(const {actorId,view} of q.views){
  const raw=bytes(canonical(codec?await encodeSections(view,codec):view));if(!raw.length||raw.length>MAX_VIEW_BYTES)fail('view size');
  const generation='g:'+await fingerprint([q.claimId,actorId,seq]),m=manifest({generation,seq,expiresAt,bytes:raw.length,pages:Math.ceil(raw.length/PAGE_BYTES),sha256:await sha(raw)});
  manifests.push({actorId,manifest:m});
  for(let i=0;i<m.pages;i+=4){const pages=Array.from({length:Math.min(4,m.pages-i)},(_,n)=>({index:i+n,chunk:b64(raw.subarray((i+n)*PAGE_BYTES,(i+n+1)*PAGE_BYTES))}));stage.push(operation({...finish,id:'page:'+generation.slice(2,34)+':'+i+':'+pages.length,kind:'game.stage',payload:{...common,recipient:actorId,manifest:m,pages}}));}
  discard.push(operation({...finish,id:'discard:'+generation.slice(2,34),kind:'game.discard',payload:{...common,recipient:actorId,manifest:m}}));
 }
 return {stage,discard,finish:operation({...finish,payload:{...common,result:q.result,manifests}}),manifests};
}
export class PageAssembler{
 constructor(s,scope,epoch,codec=null){this.codec=codec;if(!equalScope(s.scope,scope)||s.epoch!==epoch||s.state?.mode!=='synthetic-game-fixture')fail('snapshot scope');natural(s.revision);natural(s.eventCursor);this.s=copy(s);this.m=manifest(s.state.partyManifest);this.parts=new Map();this.failed=false;}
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
  const envelope=copy(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));const v=this.codec?await decodeSections(envelope,this.codec):envelope;if(v?.type!=='view'||v.format)fail('unsupported projection');
  return {...this.s,state:{mode:'synthetic-game-fixture',party:v}};
 }
}
