// CLOUD-05A isolated client-side bridge; b276 imports it only for local demo.
// Reuse the existing finance validator and immutable durable outbox. No transport
// or billing API; no automatic reconnect, unpause, retry or new operation ID.
import {usageSnapshot} from './finance.mjs';
import {CloudError,receipt,equalScope} from './contract.mjs';
const units={functionCalls:'call',functionGiBH:'GiB*h',ydbRU:'RU',gatewayCalls:'request',ydbStorageGiBH:'GiB*h'};

export function applyFinancialGuard(session, view, {now=Date.now(),maxAgeMs=300000}={}) {
  let snapshot=null,reason='metrics_unavailable';
  try {
    if(!view||typeof view.paused!=='boolean'||!Number.isSafeInteger(view.fence)||view.fence<0||
       !Number.isSafeInteger(now)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0||
       view.snapshot?.timezone!=='UTC+03:00')throw Error();
    snapshot=usageSnapshot(view.snapshot);
    if(snapshot.providerId!==session.scope.providerId||snapshot.accountRef!==session.scope.accountRef||snapshot.scope!=='account')throw Error();
    const fresh=t=>Number.isSafeInteger(t)&&t>=snapshot.billingPeriodStart&&t<=now&&now-t<=maxAgeMs;
    const valid=snapshot.billingPeriodStart!==null&&now>=snapshot.billingPeriodStart&&now<snapshot.billingPeriodEnd&&
      fresh(snapshot.updatedAt)&&['charges','payable'].every(k=>snapshot[k].quality==='actual'&&fresh(snapshot[k].asOf))&&
      snapshot.quotas.length===Object.keys(units).length&&new Set(snapshot.quotas.map(q=>q.id)).size===Object.keys(units).length&&snapshot.quotas.every(q=>units[q.id]===q.unit&&q.periodStart===snapshot.billingPeriodStart&&q.periodEnd===snapshot.billingPeriodEnd&&
        [q.consumed,q.freeLimit].every(m=>m.quality==='actual'&&fresh(m.asOf)));
    reason=view.paused?view.reason||'paused':view.critical||(!valid?'metrics_unavailable':null);
  }catch{snapshot=null;reason='metrics_unavailable';}
  if(reason)session.setPaused(true);
  // A fresh view or calendar rollover never clears local pause by itself.
  return {snapshot,paused:session.paused,reason,mayRequestResume:!reason};
}

export async function recoverPausedReceipts(session,recoverReceipt,{limit=5}={}) {
  if(!session.paused||typeof recoverReceipt!=='function'||!Number.isSafeInteger(limit)||limit<1||limit>5)
    throw new CloudError('invalid','explicit bounded receipt recovery required');
  return session.exclusive(async()=>{
    let checked=0,acknowledged=0;
    for(const {op} of session.outbox.pending().slice(0,limit)){
      if(!session.paused||!equalScope(op.scope,session.scope))break;
      try{
        checked++;
        const r=await recoverReceipt(session.scope,op);
        if(r!==null){session.outbox.acknowledge(receipt(r,op));acknowledged++;}
      }catch{break;}
    }
    // Never submit or discard absent/uncertain operations, including after errors.
    return {checked,acknowledged,remaining:session.outbox.pending().length,paused:session.paused};
  });
}
