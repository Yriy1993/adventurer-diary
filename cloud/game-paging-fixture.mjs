// 07B-2 Node-only local proof; never in browser runtime. Byte-bound transport
// over the same compact gateway and existing operation envelopes.
import {createHash} from 'node:crypto';
import {CloudError,canonical,copy,operation,equalScope,natural} from './contract.mjs';
import {encodeSections,decodeSections} from './game-sections-fixture.mjs';
export const PAGE_BYTES=768, MAX_PAGES=16, MAX_VIEW_BYTES=PAGE_BYTES*MAX_PAGES, TTL=60;
const fail=(code,msg)=>{throw new CloudError(code,msg);};
const sha=b=>createHash('sha256').update(b).digest('hex');
// Match the server's canonical ASCII JSON format for the fixture's integer,
// boolean, string, null and object/array command envelopes.
const ascii=x=>canonical(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export const fingerprint=x=>sha(Buffer.from(ascii(x)));
export function planPagedFinish(finish,claim,{seq=1,expiresAt=claim.claimAt+TTL,batchSize=4,sections=false}={}){
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>4||!Number.isSafeInteger(seq)||seq<1||seq>32||!Number.isSafeInteger(expiresAt)||expiresAt<=claim.claimAt)fail('invalid','stage expiry/seq');
  const q=finish.payload,common={actorId:q.actorId,operationId:q.operationId,fingerprint:q.fingerprint,claimId:q.claimId};
  const manifests=[],stage=[],discard=[];
  for(const {actorId,view} of q.views){
    const raw=Buffer.from(canonical(sections?encodeSections(view):view),'utf8'),generation='g:'+fingerprint([q.claimId,actorId,seq]);
    if(raw.length<1||raw.length>MAX_VIEW_BYTES)fail('invalid','bounded view size');
    const m={generation,seq,expiresAt,bytes:raw.length,pages:Math.ceil(raw.length/PAGE_BYTES),sha256:sha(raw)};
    manifests.push({actorId,manifest:m});
    for(let i=0;i<m.pages;i+=batchSize){
      const pages=Array.from({length:Math.min(batchSize,m.pages-i)},(_,n)=>({index:i+n,chunk:raw.subarray((i+n)*PAGE_BYTES,(i+n+1)*PAGE_BYTES).toString('base64')}));
      stage.push(operation({...finish,id:'page:'+generation.slice(2,34)+':'+i+':'+pages.length,kind:'game.stage',payload:{...common,recipient:actorId,manifest:m,pages}}));
    }
    discard.push(operation({...finish,id:'discard:'+generation.slice(2,34),kind:'game.discard',payload:{...common,recipient:actorId,manifest:m}}));
  }
  return {stage,discard,finish:operation({...finish,payload:{...common,result:q.result,manifests}}),manifests};
}
export function validateManifest(m){
  if(!m||Object.keys(m).sort().join(',')!=='bytes,expiresAt,generation,pages,seq,sha256'||
     !Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX_VIEW_BYTES||m.pages!==Math.ceil(m.bytes/PAGE_BYTES)||
     !Number.isSafeInteger(m.seq)||m.seq<1||m.seq>32||!Number.isSafeInteger(m.expiresAt)||m.expiresAt<0||
     typeof m.generation!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(m.generation)||!/^([0-9a-f]{64})$/.test(m.sha256))
    fail('invalid','manifest');
  return copy(m);
}
export class PageAssembler {
  constructor(snapshot,scope,epoch){
    if(!equalScope(snapshot.scope,scope)||snapshot.epoch!==epoch||snapshot.state?.mode!=='synthetic-game-fixture')fail('forbidden','snapshot scope');
    natural(snapshot.revision);natural(snapshot.eventCursor);
    this.snapshot=copy(snapshot);this.scope=copy(scope);this.epoch=epoch;this.manifest=validateManifest(snapshot.state.partyManifest);
    this.parts=new Map();this.failed=false;
  }
  add(page){
    if(this.failed)fail('conflict','discard ambiguous generation');
    try{
      if(page?.type!=='game-page'||!equalScope(page.scope,this.scope)||page.epoch!==this.epoch||page.revision!==this.snapshot.revision||page.eventCursor!==this.snapshot.eventCursor||
         canonical(validateManifest(page.manifest))!==canonical(this.manifest)||!Number.isSafeInteger(page.index)||page.index<0||page.index>=this.manifest.pages||
         typeof page.chunk!=='string'||page.chunk.length>1024)fail('invalid','page identity');
      const raw=Buffer.from(page.chunk,'base64'),expected=page.index===this.manifest.pages-1?this.manifest.bytes-PAGE_BYTES*page.index:PAGE_BYTES;
      if(raw.toString('base64')!==page.chunk||raw.length!==expected)fail('invalid','page bytes');
      const old=this.parts.get(page.index);
      if(old&&!old.equals(raw))fail('id_collision','conflicting duplicate');
      this.parts.set(page.index,raw);
      return this.parts.size===this.manifest.pages;
    } catch(e){this.failed=true;this.parts.clear();throw e;}
  }
  addBatch(batch){
    if(batch?.type!=='game-pages'||!Array.isArray(batch.pages)||batch.pages.length<1||batch.pages.length>4){this.failed=true;this.parts.clear();fail('invalid','page batch');}
    for(const page of batch.pages){if(!page||Object.keys(page).sort().join(',')!=='chunk,index'){this.failed=true;this.parts.clear();fail('invalid','page fields');}this.add({type:'game-page',scope:batch.scope,epoch:batch.epoch,revision:batch.revision,eventCursor:batch.eventCursor,manifest:batch.manifest,index:page.index,chunk:page.chunk});}
    return this.parts.size===this.manifest.pages;
  }
  complete(){
    if(this.failed||this.parts.size!==this.manifest.pages)fail('conflict','incomplete generation');
    const raw=Buffer.concat(Array.from({length:this.manifest.pages},(_,i)=>this.parts.get(i)));
    if(raw.length!==this.manifest.bytes||sha(raw)!==this.manifest.sha256){this.failed=true;this.parts.clear();fail('invalid','checksum');}
    const view=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));const safe=copy(view?.format==='party-sections-v1'?decodeSections(view):view);
    return {...copy(this.snapshot),state:{mode:'synthetic-game-fixture',party:safe}};
  }
}
