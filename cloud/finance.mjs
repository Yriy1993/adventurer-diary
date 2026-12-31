import {CloudError,copy,PROVIDERS,id} from './contract.mjs';
function invalid(msg){throw new CloudError('invalid',msg);}
export function measurement(value, quality, asOf=null) {
  if(!['actual','estimate','unavailable'].includes(quality)) invalid('quality');
  if(quality==='unavailable') {
    if(value!==null) invalid('unavailable must not be zero');
  } else if(typeof value!=='number'||!Number.isFinite(value)||value<0) invalid('value');
  if(asOf!==null && (!Number.isSafeInteger(asOf)||asOf<0)) invalid('timestamp');
  if(quality!=='unavailable' && asOf===null) invalid('measurement timestamp');
  return {value,quality,asOf};
}
const checked=m=>measurement(m?.value,m?.quality,m?.asOf);
export function usageSnapshot(input) {
  if(!input||!PROVIDERS.includes(input.providerId)||typeof input.currency!=='string'||!/^[A-Z]{3}$/.test(input.currency)||
    !Number.isSafeInteger(input.updatedAt)||input.updatedAt<0||!['account','project','unknown'].includes(input.scope)||
    !Array.isArray(input.quotas)) invalid('usage snapshot');
  const quotas=input.quotas.map(q=>{
    if(typeof q.id!=='string'||!q.id||typeof q.unit!=='string'||!q.unit||
        !Number.isSafeInteger(q.periodStart)||!Number.isSafeInteger(q.periodEnd)||q.periodEnd<=q.periodStart) invalid('quota');
    return {id:q.id,unit:q.unit,periodStart:q.periodStart,periodEnd:q.periodEnd,
      consumed:checked(q.consumed),freeLimit:checked(q.freeLimit)};
  });
  const periodKnown=Number.isSafeInteger(input.billingPeriodStart)&&Number.isSafeInteger(input.billingPeriodEnd)&&
    input.billingPeriodStart>=0&&input.billingPeriodEnd>input.billingPeriodStart;
  if(!periodKnown&&!(input.billingPeriodStart===null&&input.billingPeriodEnd===null))invalid('billing period');
  const result={providerId:input.providerId,accountRef:id(input.accountRef,'accountRef'),currency:input.currency,scope:input.scope,
    updatedAt:input.updatedAt,billingPeriodStart:input.billingPeriodStart,billingPeriodEnd:input.billingPeriodEnd,quotas};
  // Separate provider-reported billing line items; do not infer payable by
  // subtraction, because credits and free tiers can overlap or lag.
  for(const k of ['charges','discounts','grantsApplied','grantRemaining','payable','forecast']) result[k]=checked(input[k]);
  return result;
}
export function assessUsage(input,budget,{now=Date.now(),maxAgeMs=24*3600000,paused=false,pauseWhenUncertain=true}={}) {
  const s=usageSnapshot(input);
  if(budget!==null && (!budget||budget.currency!==s.currency||!Number.isFinite(budget.amount)||budget.amount<=0)) invalid('budget');
  if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0) invalid('freshness');
  const results=[];
  function compare(kind,n,d,periodValid=true){
    const unknown=n.quality==='unavailable'||d.quality==='unavailable';
    const stale=!periodValid||[n,d].some(m=>m.asOf!==null&&(m.asOf>now||now-m.asOf>maxAgeMs));
    const ratio=unknown?null:d.value===0?(n.value===0?0:Infinity):n.value/d.value;
    const level=ratio===null?null:ratio>=1?100:ratio>=.9?90:ratio>=.7?70:0;
    results.push({kind,percent:ratio===Infinity?null:ratio===null?null:ratio*100,overZeroLimit:ratio===Infinity,
      level,quality:unknown?'unavailable':n.quality==='estimate'||d.quality==='estimate'?'estimate':'actual',stale});
  }
  for(const q of s.quotas) compare(q.id,q.consumed,q.freeLimit,now>=q.periodStart&&now<q.periodEnd);
  if(budget) {
    const limit=measurement(budget.amount,'actual',now);
    const periodValid=s.billingPeriodStart!==null&&now>=s.billingPeriodStart&&now<s.billingPeriodEnd;
    compare('budget-payable',s.payable,limit,periodValid); compare('budget-forecast',s.forecast,limit,periodValid);
  }
  const stale=s.updatedAt>now||now-s.updatedAt>maxAgeMs||results.some(r=>r.stale);
  const warnings=results.filter(r=>r.level>=70);
  const incomplete=s.scope==='unknown'||s.billingPeriodStart===null||!s.quotas.length||(budget!==null&&s.payable.quality==='unavailable')||
    results.some(r=>r.quality==='unavailable');
  // Conservative local pause when a known (including estimated) limit is
  // reached; stale/unknown data pauses by default, never a proof of safety.
  return {snapshot:copy(s),budget:budget&&copy(budget),warnings,checks:results,stale,incomplete,
    shouldPause:paused||warnings.some(r=>r.level===100)||(pauseWhenUncertain&&(stale||incomplete)),manualPause:paused};
}
