// 07B3a isolated Node fixture: partition the EXISTING scoped party view,
// independently compress each bounded section, use the existing paged
// manifest over the section envelope. No full GM room and no new game rules.
import {createHash} from 'node:crypto';
import {deflateSync,inflateSync} from 'node:zlib';
import {canonical,copy,CloudError} from './contract.mjs';
export const SECTION_BYTES=12288, MAX_SECTIONS=4, MAX_DECODED=SECTION_BYTES*MAX_SECTIONS;
const hash=x=>createHash('sha256').update(x).digest('hex');
const fail=()=>{throw new CloudError('invalid','scoped section envelope');};
export function encodeSections(view){
 const v=copy(view),stock=v.storages,journal={log:v.log,requests:v.requests,holds:v.holds,reserved:v.reserved,receipts:v.receipts};
 for(const k of ['storages',...Object.keys(journal)])delete v[k];
 if(!Array.isArray(stock)||stock.length>30)fail();
 const sections=[['core',v]],groups=[];
 // Split stock by bounded serialized bytes. No split of a single storage
 // record (larger than a section blocks); never discard an entry.
 let current=[];
 for(const s of stock){
   if(Buffer.byteLength(canonical([s]))>SECTION_BYTES)fail();
   if(current.length&&Buffer.byteLength(canonical([...current,s]))>SECTION_BYTES){groups.push(current);current=[];}
   current.push(s);
 }
 groups.push(current);if(groups.length>2)fail();
 groups.forEach((g,i)=>sections.push(['stock'+i,g]));sections.push(['journal',journal]);
 const packet={format:'party-sections-v1',sections:sections.map(([name,value])=>{
   const raw=Buffer.from(canonical(value));if(raw.length>SECTION_BYTES)fail();
   return {name,bytes:raw.length,sha256:hash(raw),data:deflateSync(raw,{level:6}).toString('base64')};
 })};
 if(packet.sections.length>MAX_SECTIONS)fail();
 return packet;
}
export function decodeSections(packet){
 if(packet?.format!=='party-sections-v1'||!Array.isArray(packet.sections)||packet.sections.length<3||packet.sections.length>MAX_SECTIONS||Object.keys(packet).sort().join(',')!=='format,sections')fail();
 const seen=new Set(),parts={};let sum=0;
 for(const x of packet.sections){
  if(!x||Object.keys(x).sort().join(',')!=='bytes,data,name,sha256'||!['core','stock0','stock1','journal'].includes(x.name)||seen.has(x.name)||!Number.isInteger(x.bytes)||x.bytes<1||x.bytes>SECTION_BYTES||typeof x.data!=='string'||x.data.length>16384||!/^[a-f0-9]{64}$/.test(x.sha256))fail();
  seen.add(x.name);const b=Buffer.from(x.data,'base64');if(b.toString('base64')!==x.data)fail();
  const raw=inflateSync(b,{maxOutputLength:SECTION_BYTES});
  if(raw.length!==x.bytes||hash(raw)!==x.sha256)fail();sum+=raw.length;
  parts[x.name]=copy(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));
 }
 if(sum>MAX_DECODED||!parts.core||!Array.isArray(parts.stock0)||!parts.journal||parts.stock1&&!Array.isArray(parts.stock1))fail();
 const keys=['holds','log','receipts','requests','reserved'];
 if(Object.keys(parts.journal).sort().join(',')!==keys.join(',')||['storages',...keys].some(k=>Object.hasOwn(parts.core,k)))fail();
 return copy({...parts.core,storages:parts.stock0.concat(parts.stock1||[]),...parts.journal});
}
