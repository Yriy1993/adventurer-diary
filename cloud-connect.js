/* b266 CLOUD-03A: local, synthetic invitation fixture. This is NOT a provider,
   real issuer or production auth. No storage, network, URL, credentials or save. */
(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else (root.SW=root.SW||{}).createCloudDemo266=factory;
})(typeof window!=='undefined'?window:globalThis,function createCloudDemo266(opts){
  'use strict';
  var now=opts&&opts.now||Date.now;
  var mint=opts&&opts.mint||function(){
    var c=typeof window!=='undefined'&&window.crypto;
    if(!c||!c.getRandomValues)throw Error('random unavailable');
    return Array.from(c.getRandomValues(new Uint8Array(12)),function(x){return x.toString(16).padStart(2,'0');}).join('');
  };
  var TTL=120000, PREFIX='SWCLOUD1:DEMO:', limit=32;
  var scope=Object.freeze({provider:'yandex',account:'demo-account',campaign:'demo-campaign',role:'player'});
  var campaign='Учебная кампания', records=new Map(), latest=null, started=false, online=false,
      hostStatus='idle', guestStatus='idle', preview=null, joined=null, pending=null, seq=0, error='';
  function matches(s){return !!s&&typeof s==='object'&&Object.keys(s).length===Object.keys(scope).length&&Object.keys(scope).every(function(k){return s[k]===scope[k];});}
  function codeOf(input){
    if(typeof input!=='string'||input.length>128)return null;
    var c=input.trim();return /^SWCLOUD1:DEMO:[0-9a-f]{24}$/.test(c)?c:null;
  }
  function publicInfo(r){return r?{campaign:campaign,provider:scope.provider,expires:r.expires,code:r.code,status:statusOf(r)}:null;}
  function statusOf(r){
    return r.revoked?'revoked':r.used?'reused':now()>=r.expires?'expired':'available';
  }
  function check(input,s){
    var c=codeOf(input);
    if(!c)return {ok:false,reason:'invalid'};
    var r=records.get(c);
    if(!matches(s)||!r||!matches(r.scope))return {ok:false,reason:'unknown'};
    var state=statusOf(r);
    return state==='available'?{ok:true,record:r}:{ok:false,reason:state};
  }
  function fail(reason){error=reason;guestStatus=reason==='expired'||reason==='revoked'||reason==='reused'?reason:reason==='offline'?'offline':'error';return {ok:false,reason:reason};}
  function cancel(){
    pending=null;preview=null;error='';
    if(!joined)guestStatus='idle';
  }
  function cancelPending(){if(pending||preview)cancel();}
  function start(){
    if(started)return;
    started=true;online=true;hostStatus='connected';
  }
  function stop(){
    started=false;online=false;hostStatus='disconnected';
    records.forEach(function(r){r.revoked=true;});
    latest=null;pending=null;preview=null;joined=null;error='';guestStatus='disconnected';
  }
  function issue(){
    if(!started||!online)return {ok:false,reason:'offline'};
    if(records.size>=limit)return {ok:false,reason:'limit'};
    var nonce;
    try{nonce=mint();}catch(e){return {ok:false,reason:'random'};}
    if(typeof nonce!=='string'||!/^[0-9a-f]{24}$/.test(nonce)||records.has(PREFIX+nonce))return {ok:false,reason:'random'};
    // Each new invitation is independent, but the prior unredeemed invite is cancelled.
    if(latest&&!latest.used)latest.revoked=true;
    latest={scope:scope,code:PREFIX+nonce,expires:now()+TTL,used:false,revoked:false};
    records.set(latest.code,latest);
    return {ok:true,invite:publicInfo(latest)};
  }
  function revoke(){
    if(!latest)return;
    latest.revoked=true;
    if(joined===latest||preview===latest||pending&&pending.record===latest){
      joined=null;preview=null;pending=null;fail('revoked');
    }
  }
  function setOnline(value){
    if(!started)return;
    online=!!value;hostStatus=online?'connected':'offline';
    if(joined){guestStatus=online?'connected':'offline';error=online?'':'offline';}
  }
  function inspect(input,s){
    if(joined)return {ok:false,reason:'already'};
    cancel();
    var c=check(input,s||scope);
    if(!c.ok)return fail(c.reason);
    preview=c.record;guestStatus='preview';error='';
    return {ok:true,invite:publicInfo(preview)};
  }
  function begin(s){
    if(joined)return {ok:false,reason:'already'};
    if(pending)return {ok:false,reason:'pending'};
    if(!preview)return fail('invalid');
    var c=check(preview.code,s||scope);
    if(!c.ok){preview=null;return fail(c.reason);}
    if(!started||!online)return fail('offline');
    pending={id:++seq,record:c.record};
    guestStatus='pending';error='';
    return {ok:true,id:pending.id};
  }
  function finish(id,s){
    if(!pending||pending.id!==id)return {ok:false,reason:'cancelled'};
    var r=pending.record;pending=null;
    var c=check(r.code,s||scope);
    if(!c.ok){preview=null;return fail(c.reason);}
    if(!started||!online)return fail('offline');
    r.used=true;joined=r;preview=null;guestStatus='connected';error='';
    return {ok:true};
  }
  function resume(){
    if(!joined)return fail('invalid');
    if(!started||!online)return fail('offline');
    if(joined.revoked){joined=null;return fail('revoked');}
    guestStatus='connected';error='';return {ok:true};
  }
  function disconnect(){
    pending=null;preview=null;joined=null;error='';guestStatus='disconnected';
  }
  function view(){
    if(preview&&!pending&&statusOf(preview)!=='available'){
      var reason=statusOf(preview);preview=null;fail(reason);
    }
    return {host:hostStatus,guest:guestStatus,active:started,online:online,error:error,
      latest:publicInfo(latest),preview:publicInfo(preview),joined:joined?{campaign:campaign,provider:scope.provider}:null};
  }
  return Object.freeze({start:start,stop:stop,issue:issue,revoke:revoke,setOnline:setOnline,inspect:inspect,begin:begin,finish:finish,
    cancel:cancel,cancelPending:cancelPending,disconnect:disconnect,resume:resume,view:view,scope:function(){return Object.assign({},scope);}});
});
