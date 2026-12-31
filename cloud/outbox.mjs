import {CloudError,canonical,copy,scopeOf,equalScope,operation,receipt,natural} from './contract.mjs';
// Synchronous storage interface: getItem/setItem. One writer per scope,
// concurrent tabs require a real cross-context lock / transaction later.
export const queueKey = scope => 'sw.cloud01.outbox.v1:'+encodeURIComponent(canonical(scopeOf(scope)));
export class DurableOutbox {
  constructor(storage,scope,{limit=512}={}) {
    this.storage=storage; this.scope=scopeOf(scope); this.key=queueKey(scope);
    this.limit=natural(limit); if(!limit) throw new CloudError('invalid','queue limit');
    try {this.raw=storage.getItem(this.key);} catch {throw new CloudError('storage','read failed');}
    this.data=this.raw===null?{version:1,scope:this.scope,rows:[]}:this.decode(this.raw);
  }
  decode(raw) {
    try {
      const d=JSON.parse(raw);
      if(d.version!==1||!equalScope(d.scope,this.scope)||!Array.isArray(d.rows)||d.rows.length>this.limit) throw Error();
      const seen=new Set();
      const rows=d.rows.map(row=>{
        const op=operation(row.op);
        if(!equalScope(op.scope,this.scope)||seen.has(op.id)) throw Error();
        seen.add(op.id);
        if(row.receipt===null) return {op,receipt:null};
        return {op,receipt:receipt(row.receipt,op)};
      });
      return {version:1,scope:this.scope,rows};
    } catch {throw new CloudError('storage','invalid saved outbox; preserve for recovery');}
  }
  commit(rows) {
    const next={version:1,scope:this.scope,rows};
    const raw=canonical(next);
    try {
      // Detect a stale writer before overwrite (not an atomic multi-tab CAS).
      if(this.storage.getItem(this.key)!==this.raw) throw new CloudError('conflict','outbox writer changed; reopen');
      this.storage.setItem(this.key,raw);
    } catch(e) {if(e instanceof CloudError) throw e; throw new CloudError('storage','outbox write failed; previous queue retained');}
    this.raw=raw; this.data=next;
  }
  enqueue(input) {
    const op=operation(input);
    if(!equalScope(op.scope,this.scope)) throw new CloudError('invalid','outbox scope mismatch');
    const old=this.data.rows.find(x=>x.op.id===op.id);
    if(old) {
      if(canonical(old.op)!==canonical(op)) throw new CloudError('id_collision','operation ID reused');
      return copy(old);
    }
    if(this.data.rows.length>=this.limit) throw new CloudError('storage','queue limit; export/reconcile, no eviction');
    const row={op,receipt:null};
    this.commit([...this.data.rows,row]); return copy(row);
  }
  acknowledge(r) {
    const row=this.data.rows.find(x=>x.op.id===r?.operationId);
    if(!row) throw new CloudError('invalid','unknown receipt');
    const verified=receipt(r,row.op);
    if(row.receipt) {
      if(canonical(row.receipt)!==canonical(verified)) throw new CloudError('conflict','receipt changed');
      return copy(row.receipt);
    }
    this.commit(this.data.rows.map(x=>x===row?{op:row.op,receipt:verified}:x));
    return copy(verified);
  }
  all(){return copy(this.data.rows);}
  pending(){return this.all().filter(x=>x.receipt===null);}
}
