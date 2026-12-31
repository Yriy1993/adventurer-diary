// CLOUD-01: isolated browser-compatible contract, not loaded by b265.
export const PROTOCOL = 1;
export const PROVIDERS = Object.freeze(['yandex', 'cloudflare', 'test']);
export const PROVIDER_METHODS = Object.freeze([
  'connect', 'disconnect', 'health', 'createCampaign', 'openCampaign', 'readState',
  'submit', 'getReceipt', 'eventsSince', 'resume', 'getUsage', 'exportCampaign', 'restoreCampaign'
]);
export const FILE_METHODS = Object.freeze(['list', 'put', 'read', 'remove', 'exportManifest']);
export const STATES = Object.freeze(['offline','connecting','online','degraded','auth_required','conflict','paused']);
export const ERROR_CODES = Object.freeze(['network','unauthorized','forbidden','conflict','invalid','unavailable','quota','storage','id_collision']);
export class CloudError extends Error {
  constructor(code, message) { super(message); this.name = 'CloudError'; this.code = code; }
}
const fail = (message) => { throw new CloudError('invalid',message); };
export function id(value, label='ID') {
  if(typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value)) fail(label);
  return value;
}
export function natural(value, label='number') {
  if(!Number.isSafeInteger(value)||value<0) fail(label);
  return value;
}
// Stable JSON, independent of property ordering. Reject unsupported and dangerous
// keys instead of lossy coercion. No application objects/functions/credentials.
export function canonical(value, depth=0) {
  if(depth>32) fail('JSON nesting');
  if(value===null || typeof value==='string'||typeof value==='boolean') return JSON.stringify(value);
  if(typeof value==='number' && Number.isFinite(value)) return JSON.stringify(value);
  if(Array.isArray(value)) {
    if(Object.keys(value).length!==value.length) fail('sparse/extended array');
    return '['+Array.from(value, v=>canonical(v,depth+1)).join(',')+']';
  }
  if(value && typeof value==='object' && [Object.prototype,null].includes(Object.getPrototypeOf(value))) {
    const keys=Object.keys(value).sort();
    if(keys.some(k=>['__proto__','constructor','prototype'].includes(k))) fail('unsafe key');
    return '{'+keys.map(k=>JSON.stringify(k)+':'+canonical(value[k],depth+1)).join(',')+'}';
  }
  fail('JSON value');
}
export const copy = value => JSON.parse(canonical(value));
export function scopeOf(s) {
  if(!s||!PROVIDERS.includes(s.providerId)) fail('provider');
  return {providerId:s.providerId,accountRef:id(s.accountRef,'accountRef'),
    campaignId:id(s.campaignId,'campaignId'),actorId:id(s.actorId,'actorId')};
}
export function equalScope(a,b) { return canonical(scopeOf(a))===canonical(scopeOf(b)); }
export function connectionConfig(input) {
  if(!input||!PROVIDERS.includes(input.providerId)) fail('provider');
  const accountRef=id(input.accountRef,'accountRef');
  let endpoint=null;
  if(input.providerId!=='test') {
    let u; try {u=new URL(input.endpoint);} catch {fail('endpoint');}
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash) fail('HTTPS endpoint without credentials/query');
    endpoint=u.href;
  } else if(input.endpoint!=null) fail('test provider is local only');
  // No token/passwords or unknown fields returned/persisted.
  return Object.freeze({protocol:PROTOCOL,providerId:input.providerId,accountRef,endpoint});
}
export function operation(input) {
  if(!input||typeof input!=='object') fail('operation');
  const result={protocol:PROTOCOL,scope:scopeOf(input.scope),id:id(input.id),
    epoch:id(input.epoch,'epoch'),baseRevision:natural(input.baseRevision,'baseRevision'),
    kind:id(input.kind,'kind'),payload:copy(input.payload),createdAt:natural(input.createdAt,'createdAt')};
  if(input.protocol!==undefined && input.protocol!==PROTOCOL) fail('protocol');
  if(new TextEncoder().encode(canonical(result)).length>65536) fail('operation too large');
  return result;
}
export function makeOperation(data,{newId=()=>globalThis.crypto.randomUUID(),now=Date.now}={}) {
  return operation({...data,id:newId(),createdAt:now()});
}
export function receipt(input,op) {
  if(!input||input.protocol!==PROTOCOL||!equalScope(input.scope,op.scope)||input.operationId!==op.id||
      input.operationEpoch!==op.epoch||!['applied','rejected'].includes(input.status)) fail('receipt identity');
  if(input.status==='applied' && input.reason!==null) fail('receipt reason');
  if(input.status==='rejected' && !['epoch','revision','forbidden','invalid'].includes(input.reason)) fail('receipt reason');
  const r={protocol:PROTOCOL,scope:scopeOf(input.scope),operationId:op.id,operationEpoch:op.epoch,
    status:input.status,reason:input.reason,epoch:id(input.epoch,'epoch'),revision:natural(input.revision,'revision')};
  if(r.status==='applied'&&(r.epoch!==op.epoch||r.revision!==op.baseRevision+1)) fail('applied receipt revision');
  return r;
}
export function assertProvider(p) {
  for(const name of PROVIDER_METHODS) if(typeof p?.[name]!=='function') fail('missing provider method: '+name);
  return p;
}
