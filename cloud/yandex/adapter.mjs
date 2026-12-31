import {CloudError,connectionConfig,scopeOf,equalScope,operation,receipt,natural,id,copy} from '../contract.mjs';
import {measurement,usageSnapshot} from '../finance.mjs';
const unsupported=()=>{throw new CloudError('unavailable','method reserved for later provisioning/archive package');};
const codes=new Set(['network','unauthorized','forbidden','conflict','invalid','unavailable','quota','storage','id_collision']);
const safeToken=/^[A-Za-z0-9_-]{43}$/;
const maxBytes=8192;
function validateEndpoint(value){
  let u;try{u=new URL(value);}catch{throw new CloudError("invalid","trusted endpoint");}
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/'||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(u.hostname)||u.port)
    throw new CloudError('invalid','trusted HTTPS origin required');
  return u.origin;
}
export class YandexProvider {
  // trustedEndpoint and trustedAccount supplied by verified provisioning, not
  // by a room QR or untrusted config. tokenProvider supplies memory-only game session.
  constructor({trustedEndpoint,trustedAccount,tokenProvider,fetchImpl=globalThis.fetch,
    WebSocketImpl=globalThis.WebSocket,now=Date.now,random=Math.random,
    timer=setTimeout,clearTimer=clearTimeout,pollMs=5000,maxAttempts=4,maxCalls=160}){
    this.origin=validateEndpoint(trustedEndpoint);this.account=id(trustedAccount);
    if(typeof tokenProvider!=='function'||typeof fetchImpl!=='function'||!Number.isInteger(maxCalls)||maxCalls<1||maxCalls>400||
      !Number.isInteger(maxAttempts)||maxAttempts<0||maxAttempts>4||!Number.isInteger(pollMs)||pollMs<500||pollMs>60000)
      throw new CloudError('invalid','test client limit');
    Object.assign(this,{tokenProvider,fetchImpl,WebSocketImpl,now,random,timer,clearTimer,pollMs,maxAttempts,maxCalls});
    this.scope=null;this.token=null;this.deadline=null;this.calls=0;this.paused=false;this.watch=null;
  }
  guard(scope){
    if(!this.scope||!equalScope(scope,this.scope)||!this.token)throw new CloudError('unauthorized','not connected');
    if(this.paused||this.now()>=this.deadline||this.calls>=this.maxCalls){
      this.pauseTransport();throw new CloudError('quota','test budget or deadline');
    }
    this.calls++;
  }
  async connect(config,scope){
    const c=connectionConfig(config),s=scopeOf(scope);
    if(c.providerId!=='yandex'||s.providerId!=='yandex'||c.accountRef!==this.account||
      s.accountRef!==this.account||validateEndpoint(c.endpoint)!==this.origin)
      throw new CloudError('invalid','endpoint or scope mismatch');
    await this.disconnect();
    const credential=await this.tokenProvider(s);
    if(!safeToken.test(credential?.token)||!Number.isSafeInteger(credential.expiresAt)||credential.expiresAt<=this.now()||
       credential.expiresAt>this.now()+600000)
      throw new CloudError('unauthorized','invalid short test session');
    // Reconnect never replenishes test calls or extends the first local deadline.
    this.deadline=this.deadline===null?credential.expiresAt:Math.min(this.deadline,credential.expiresAt);
    this.token=credential.token;this.scope=s;this.paused=false;
    try{await this.health();}catch(e){await this.disconnect();throw e;}
  }
  async disconnect(){this.stopWatch();this.token=null;this.scope=null;}
  pauseTransport(){this.paused=true;this.stopWatch();}
  async request(scope,action,payload=null){
    this.guard(scope);
    const body=JSON.stringify({scope:scopeOf(scope),action,payload});
    if(new TextEncoder().encode(body).length>maxBytes)throw new CloudError('invalid','test payload too large');
    let r,j;
    try{
      r=await this.fetchImpl(this.origin+'/v1/rpc',{method:'POST',
        headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},
        body,redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)});
      const raw=await r.text();
      if(raw.length>131072)throw new Error('oversize');
      j=JSON.parse(raw);
    }catch{throw new CloudError('network','request or response lost');}
    if(!r.ok){
      const code=codes.has(j?.error)?j.error:r.status===401?'unauthorized':r.status===403?'forbidden':r.status===429?'quota':'unavailable';
      if(['quota','unauthorized','forbidden'].includes(code))this.pauseTransport();
      throw new CloudError(code,'Yandex test endpoint rejected request');
    }
    return j;
  }
  verifyState(j,scope){
    if(!j||!equalScope(j.scope,scope))throw new CloudError('invalid','state scope');
    id(j.epoch);natural(j.revision);natural(j.eventCursor);
    if(!j.state||typeof j.state.counter!=='number'||natural(j.state.counter)!==j.state.counter)throw new CloudError('invalid','state');
    return copy(j);
  }
  health(){return this.request(this.scope,'health');}
  async openCampaign(s){return this.verifyState(await this.request(s,'open'),s);}
  async readState(s){return this.verifyState(await this.request(s,'state'),s);}
  async submit(input){const op=operation(input);return receipt(await this.request(op.scope,'submit',op),op);}
  async getReceipt(s,input){
    const op=operation(input);if(!equalScope(s,op.scope))throw new CloudError('invalid','receipt scope');
    const j=await this.request(s,'receipt',op);
    return j?.receipt===null?null:receipt(j?.receipt,op);
  }
  async eventsSince(s,cursor){
    const j=await this.request(s,'events',natural(cursor));
    if(!equalScope(j.scope,s)||!Array.isArray(j.events)||typeof j.reset!=='boolean')throw new CloudError('invalid','events');
    natural(j.eventCursor);if(j.reset)this.verifyState(j.snapshot,s);
    return copy(j);
  }
  async resume(s,cursor){
    return this.verifyState(await this.request(s,'resume',cursor===null||cursor===undefined?null:natural(typeof cursor==='number'?cursor:cursor.eventCursor)),s);
  }
  async getUsage(s){
    if(!this.scope||!equalScope(this.scope,s))throw new CloudError('unauthorized','scope');
    const unknown=measurement(null,'unavailable');
    return usageSnapshot({providerId:'yandex',accountRef:s.accountRef,currency:'RUB',scope:'unknown',updatedAt:this.now(),billingPeriodStart:null,billingPeriodEnd:null,quotas:[],
      charges:unknown,discounts:unknown,grantsApplied:unknown,grantRemaining:unknown,payable:unknown,forecast:unknown});
  }
  async createCampaign(){return unsupported();}
  async exportCampaign(){return unsupported();}
  async restoreCampaign(){return unsupported();}
  // WS is invalidation only: before consuming updates, resume through checked HTTPS.
  // Optional native push 'wake' + periodic authenticated watch for lost pushes.
  startWatch(s,cursor,onSnapshot,onStatus=()=>{}){
    if(!this.scope||!equalScope(s,this.scope)||typeof onSnapshot!=='function'||typeof this.WebSocketImpl!=='function')
      throw new CloudError('invalid','watch parameters');
    this.stopWatch();
    const w={scope:scopeOf(s),cursor:natural(cursor),onSnapshot,onStatus,socket:null,poll:null,retry:null,timeout:null,attempts:0,active:true,refreshing:false,dirty:false};
    this.watch=w;this.openWatch(w);return ()=>{if(this.watch===w)this.stopWatch();};
  }
  stopWatch(){
    const w=this.watch;if(!w)return;this.watch=null;w.active=false;
    for(const k of ['poll','retry','timeout'])if(w[k]!==null)this.clearTimer(w[k]);
    try{w.socket?.close();}catch{}
  }
  retryWatch(w){
    if(!w.active||this.watch!==w)return;
    for(const k of ['poll','timeout'])if(w[k]!==null){this.clearTimer(w[k]);w[k]=null;}
    w.socket=null;
    if(this.paused||this.now()>=this.deadline||w.attempts>=this.maxAttempts){w.onStatus('degraded');this.stopWatch();return;}
    const base=Math.min(8000,500*2**w.attempts++),delay=Math.round(base*(.75+.5*this.random()));
    w.onStatus('reconnecting');w.retry=this.timer(()=>{w.retry=null;this.openWatch(w);},delay);
  }
  async refresh(w){
    if(!w.active||this.watch!==w)return;
    if(w.refreshing){w.dirty=true;return;}
    w.refreshing=true;
    try{
      do{
        w.dirty=false;const info=await this.resume(w.scope,w.cursor);
        if(!w.active||this.watch!==w)return;
        // Client consumes snapshot and cursor, not application commands.
        w.cursor=info.eventCursor;w.onSnapshot(info);
      }while(w.active&&w.dirty);
    }catch(e){w.onStatus(e.code||'degraded');if(['unauthorized','quota','forbidden'].includes(e.code))this.stopWatch();else try{w.socket?.close();}catch{}}
    finally{w.refreshing=false;}
  }
  openWatch(w){
    if(!w.active||this.watch!==w)return;
    try{
      this.guard(w.scope);
      const u=new URL(this.origin+'/v1/ws');u.protocol='wss:';
      u.searchParams.set('account',w.scope.accountRef);u.searchParams.set('campaign',w.scope.campaignId);u.searchParams.set('actor',w.scope.actorId);
      const sock=new this.WebSocketImpl(u.href,['anb-v1','s.'+this.token]);w.socket=sock;
      const sendWatch=()=>{
        if(!w.active||w.socket!==sock||sock.readyState!==1)return;
        try{
          this.guard(w.scope);sock.send(JSON.stringify({scope:w.scope,cursor:w.cursor}));
          w.poll=this.timer(sendWatch,this.pollMs);
        }catch(e){w.onStatus(e.code||'degraded');this.stopWatch();}
      };
      w.timeout=this.timer(()=>{if(w.socket===sock)try{sock.close();}catch{}},6000);
      sock.addEventListener('open',()=>{
        if(w.socket!==sock||!w.active)return;
        this.clearTimer(w.timeout);w.timeout=null;
        if(sock.protocol!=='anb-v1'){this.stopWatch();w.onStatus('unauthorized');return;}
        w.onStatus('online');void this.refresh(w);
        // Force renewal before local test expiry, never stay connected indefinitely.
        w.timeout=this.timer(()=>{try{sock.close();}catch{}},Math.max(1,Math.min(55*60000,this.deadline-this.now())));
        sendWatch();
      });
      sock.addEventListener('message',async e=>{
        if(w.socket!==sock||!w.active)return;
        try{
          const raw=typeof e.data==='string'?e.data:e.data instanceof Blob?await e.data.text():new TextDecoder().decode(e.data);
          if(raw.length>maxBytes)throw Error('length');const j=JSON.parse(raw);
          if(!w.active||w.socket!==sock)return;
          if(j.error){w.onStatus(j.error);this.stopWatch();return;}
          if(j.type==='wake'){void this.refresh(w);return;}
          if(j.type!=='invalidate'||!equalScope(j.scope,w.scope)||typeof j.changed!=='boolean')throw Error('message');
          natural(j.eventCursor);id(j.epoch);
          if(j.changed||j.eventCursor!==w.cursor)void this.refresh(w);
        }catch{w.onStatus('invalid');this.stopWatch();}
      });
      sock.addEventListener('error',()=>{if(w.socket===sock&&w.active)try{sock.close();}catch{}});
      sock.addEventListener('close',()=>{if(w.socket===sock&&w.active)this.retryWatch(w);});
    }catch(e){w.onStatus(e.code||'degraded');if(e.code==='quota'||e.code==='unauthorized')this.stopWatch();else this.retryWatch(w);}
  }
}
