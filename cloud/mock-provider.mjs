import {CloudError,PROTOCOL,canonical,copy,scopeOf,equalScope,operation,natural} from './contract.mjs';
import {measurement,usageSnapshot} from './finance.mjs';
function fail(code,msg){throw new CloudError(code,msg);}
const ck=s=>canonical([s.accountRef,s.campaignId]);
const rk=op=>canonical([op.scope.actorId,op.id]);
// Deliberately test-only synthetic data. Shared in-memory server for two clients;
// no real auth, transaction guarantees, billing, browser storage or network.
export function createTestServer(identities,{newEpoch=()=>globalThis.crypto.randomUUID()}={}){
  const roles=new Map(identities.map(x=>[canonical([x.accountRef,x.campaignId,x.actorId]),x.role]));
  const campaigns=new Map();
  return {roles,campaigns,newEpoch};
}
export class MockProvider {
  constructor(server,{now=Date.now}={}){this.server=server;this.now=now;this.connected=null;this.online=true;this.loseNextResponse=false;}
  role(scope){
    const s=scopeOf(scope);
    if(s.providerId!=='test')fail('invalid','test provider only');
    const role=this.server.roles.get(canonical([s.accountRef,s.campaignId,s.actorId]));
    if(role!=='master'&&role!=='player')fail('unauthorized','test identity unknown');
    return role;
  }
  guard(scope){
    if(!this.online)fail('network','test link offline');
    if(!this.connected||!equalScope(this.connected,scope))fail('unauthorized','not connected to scope');
    return this.role(scope);
  }
  campaign(scope){
    this.guard(scope);
    const c=this.server.campaigns.get(ck(scope));
    if(!c)fail('unavailable','campaign missing');
    return c;
  }
  snapshot(scope,c){return {scope:scopeOf(scope),epoch:c.epoch,revision:c.revision,eventCursor:c.events.length,state:{counter:c.counter}};}
  async connect(config,scope){
    if(!this.online)fail('network','test link offline');
    if(config.providerId!=='test'||config.accountRef!==scope.accountRef||config.endpoint!==null)fail('invalid','configuration mismatch');
    this.role(scope);this.connected=scopeOf(scope);
  }
  async disconnect(){this.connected=null;}
  async health(){return {online:this.online&&this.connected!==null,synthetic:true};}
  async createCampaign(scope){
    if(this.guard(scope)!=='master')fail('forbidden','master required');
    if(this.server.campaigns.has(ck(scope)))fail('conflict','campaign already exists');
    const c={epoch:this.server.newEpoch(),revision:0,counter:0,receipts:new Map(),events:[]};
    this.server.campaigns.set(ck(scope),c);
    return this.snapshot(scope,c);
  }
  async openCampaign(scope){return this.readState(scope);}
  async readState(scope){return this.snapshot(scope,this.campaign(scope));}
  async resume(scope,_cursor){return this.readState(scope);}
  async eventsSince(scope,cursor){
    const c=this.campaign(scope);natural(cursor);
    if(cursor>c.events.length)fail('conflict','cursor ahead');
    return {scope:scopeOf(scope),events:copy(c.events.slice(cursor)),eventCursor:c.events.length};
  }
  // Lookup must bind the entire immutable request (production can compare a
  // canonical request digest) and never return another actor's receipt.
  async getReceipt(scope,input){
    const c=this.campaign(scope),op=operation(input);
    if(!equalScope(scope,op.scope))fail('invalid','scope mismatch');
    const old=c.receipts.get(rk(op));
    if(!old)return null;
    if(old.request!==canonical(op))fail('id_collision','same ID, different request');
    return copy(old.receipt);
  }
  async submit(input){
    const op=operation(input),s=op.scope,c=this.campaign(s),role=this.role(s),old=c.receipts.get(rk(op));
    if(old){
      if(old.request!==canonical(op))fail('id_collision','same ID, different request');
      return copy(old.receipt);
    }
    let reason=null;
    if(op.epoch!==c.epoch)reason='epoch';
    else if(op.baseRevision!==c.revision)reason='revision';
    else if(role!=='master')reason='forbidden';
    else if(op.kind!=='test.increment'||canonical(op.payload)!=='{"amount":1}'||!Number.isSafeInteger(c.counter+1)||!Number.isSafeInteger(c.revision+1))reason='invalid';
    if(reason===null){
      c.counter++;c.revision++;
      c.events.push({cursor:c.events.length+1,epoch:c.epoch,revision:c.revision,type:'test.increment',counter:c.counter});
    }
    const r={protocol:PROTOCOL,scope:s,operationId:op.id,operationEpoch:op.epoch,
      status:reason===null?'applied':'rejected',reason,epoch:c.epoch,revision:c.revision};
    c.receipts.set(rk(op),{request:canonical(op),receipt:r});
    // Simulated server commit then loss of reply; retry uses same receipt.
    if(this.loseNextResponse){this.loseNextResponse=false;this.online=false;fail('network','reply lost');}
    return copy(r);
  }
  // Test hook emulates a new master authority epoch; retains old receipts.
  async rotateTestEpoch(scope){
    if(this.guard(scope)!=='master')fail('forbidden','master required');
    const c=this.campaign(scope);c.epoch=this.server.newEpoch();return this.snapshot(scope,c);
  }
  async getUsage(scope){
    this.guard(scope);
    const missing=measurement(null,'unavailable');
    return usageSnapshot({providerId:scope.providerId,accountRef:scope.accountRef,currency:'RUB',scope:'unknown',updatedAt:this.now(),billingPeriodStart:null,billingPeriodEnd:null,quotas:[],
      charges:missing,discounts:missing,grantsApplied:missing,grantRemaining:missing,payable:missing,forecast:missing});
  }
  async exportCampaign(scope){
    if(this.guard(scope)!=='master')fail('forbidden','master required');
    const c=this.campaign(scope);
    return {version:1,kind:'cloud01-test-archive',state:{counter:c.counter}};
  }
  async restoreCampaign(scope,archive){
    if(this.guard(scope)!=='master')fail('forbidden','master required');
    if(archive?.version!==1||archive.kind!=='cloud01-test-archive')fail('invalid','synthetic archive only');
    const counter=natural(archive.state?.counter);
    if(this.server.campaigns.has(ck(scope)))fail('conflict','campaign already exists');
    const c={epoch:this.server.newEpoch(),revision:0,counter,receipts:new Map(),events:[]};
    this.server.campaigns.set(ck(scope),c);return this.snapshot(scope,c);
  }
}
