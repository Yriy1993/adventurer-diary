import {YandexProvider} from './adapter.mjs';
import {CloudError,equalScope,scopeOf,natural} from '../contract.mjs';
// Isolated HTTPS-only variant. JWT is supplied from trusted short-lived
// provisioning, never from URL/QR/localStorage; the game token remains separate.
export class YandexHttpsProvider extends YandexProvider {
  constructor({tokenProvider,fetchImpl=globalThis.fetch,pollMs=15000,...opts}){
    let jwt=null;
    const token=async s=>{
      const c=await tokenProvider(s);
      if(typeof c?.jwt!=='string'||c.jwt.length>4096||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(c.jwt))
        throw new CloudError('unauthorized','invalid short JWT');
      jwt=c.jwt;return c;
    };
    super({...opts,pollMs,tokenProvider:token,WebSocketImpl:null,fetchImpl:(url,request)=>{
      if(!jwt)throw new CloudError('unauthorized','no gateway JWT');
      const h={...request.headers,'X-Game-Session':request.headers.Authorization.slice(7),Authorization:'Bearer '+jwt};
      return fetchImpl(url,{...request,headers:h});
    }});
    this.clearJwt=()=>{jwt=null;};
  }
  async disconnect(){await super.disconnect();this.clearJwt();}
  startWatch(s,cursor,onSnapshot,onStatus=()=>{}){
    if(!this.scope||!equalScope(s,this.scope)||typeof onSnapshot!=='function')
      throw new CloudError('invalid','watch parameters');
    this.stopWatch();
    const w={scope:scopeOf(s),cursor:natural(cursor),onSnapshot,onStatus,active:true,poll:null,retry:null,timeout:null,refreshing:false,attempts:0};
    this.watch=w;
    const poll=async()=>{
      if(!w.active||this.watch!==w||w.refreshing)return;
      if(w.poll!==null){this.clearTimer(w.poll);w.poll=null;}
      w.refreshing=true;
      try{
        const snapshot=await this.resume(w.scope,w.cursor);
        if(!w.active||this.watch!==w)return;
        w.cursor=snapshot.eventCursor;w.attempts=0;w.onSnapshot(snapshot);w.onStatus('online');
      }catch(e){
        if(!w.active||this.watch!==w)return;
        w.onStatus(e.code||'degraded');w.attempts++;
        if(this.paused||w.attempts>this.maxAttempts){this.stopWatch();return;}
      }finally{
        w.refreshing=false;
        if(w.active&&this.watch===w)w.poll=this.timer(poll,Math.max(this.pollMs,w.attempts?Math.min(60000,1000*2**w.attempts):0));
      }
    };
    w.foreground=poll;void poll();
    return ()=>{if(this.watch===w)this.stopWatch();};
  }
  resumeForeground(){return this.watch?.foreground?.();}
}
