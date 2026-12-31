import {CloudError,assertProvider,scopeOf,equalScope,id,natural,receipt} from './contract.mjs';
// Transport-only coordinator; never applies game effects or clears local data.
export class CloudSession {
  constructor(provider,outbox,config,scope) {
    this.provider=assertProvider(provider); this.outbox=outbox; this.config=config; this.scope=scopeOf(scope);
    if(!equalScope(outbox.scope,this.scope)||config.providerId!==scope.providerId||config.accountRef!==scope.accountRef)
      throw new CloudError('invalid','scope mismatch');
    this.state='offline';this.lastError=null;this.cursor=null;this.paused=false;this.busy=false;
  }
  error(e) {
    const code=e instanceof CloudError?e.code:'network';
    this.lastError=code;
    this.state=code==='unauthorized'||code==='forbidden'?'auth_required':
      code==='conflict'||code==='id_collision'?'conflict':code==='quota'?'paused':'degraded';
    if(code==='quota'){this.paused=true;this.provider.pauseTransport?.();}
  }
  async exclusive(f) {
    if(this.busy) throw new CloudError('conflict','session operation already running');
    this.busy=true;try{return await f();}finally{this.busy=false;}
  }
  async connect(){
    return this.exclusive(async()=>{
      if(this.paused){this.state='paused';return false;}
      this.state='connecting';
      try{
        await this.provider.connect(this.config,this.scope);
        const info=await this.provider.resume(this.scope,this.cursor);
        if(!info||!equalScope(info.scope,this.scope))throw new CloudError('invalid','resume scope');
        this.cursor={epoch:id(info.epoch),revision:natural(info.revision),eventCursor:natural(info.eventCursor)};
        this.state=this.paused?'paused':'online';this.lastError=null;return true;
      }catch(e){this.error(e);return false;}
    });
  }
  async disconnect(){
    return this.exclusive(async()=>{try{await this.provider.disconnect();}finally{this.state=this.paused?'paused':'offline';}});
  }
  setPaused(pause){
    if(typeof pause!=='boolean')throw new CloudError('invalid','pause');
    if(!pause&&this.busy)throw new CloudError('conflict','wait for in-flight operation');
    this.paused=pause;
    if(pause)this.provider.pauseTransport?.();
    // Unpause requires explicit connect/resume, not immediate retry.
    this.state=pause?'paused':'offline';
  }
  applyUsage(assessment){
    if(assessment?.snapshot?.providerId!==this.scope.providerId||assessment.snapshot.accountRef!==this.scope.accountRef)
      throw new CloudError('invalid','billing scope mismatch');
    if(assessment.shouldPause)this.setPaused(true);
  }
  async flush(){
    return this.exclusive(async()=>{
      if(this.paused||this.state!=='online')return {sent:0,remaining:this.outbox.pending().length,state:this.state};
      let sent=0;
      // A terminal rejected intent represents an unresolved decision. Do not
      // skip it on reconnection; review/explicit resolution is a later layer.
      if(this.outbox.all().some(row=>row.receipt?.status==='rejected')){
        this.state='conflict';this.lastError='conflict';
        return {sent,remaining:this.outbox.pending().length,state:this.state};
      }
      try{
        // Each stored intent is immutable. Query receipt before retrying,
        // including after epoch changes; never mint a new ID on timeout.
        for(const {op} of this.outbox.pending()){
          if(this.paused)break;
          let r=await this.provider.getReceipt(this.scope,op);
          if(this.paused)break;
          if(r===null){
            const latest=await this.provider.readState(this.scope);
            if(!equalScope(latest.scope,this.scope))throw new CloudError('invalid','state scope');
            if(this.paused)break;
            if(latest.epoch!==op.epoch||latest.revision!==op.baseRevision){
              this.state='conflict';this.lastError='conflict';break;
            }
            r=await this.provider.submit(op);sent++;
          }
          this.outbox.acknowledge(receipt(r,op));
          if(r.status==='rejected'){this.state='conflict';this.lastError=r.reason;break;}
        }
      }catch(e){this.error(e);}
      if(this.paused)this.state='paused';
      return {sent,remaining:this.outbox.pending().length,state:this.state};
    });
  }
}
