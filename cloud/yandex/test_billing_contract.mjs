import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {usageSnapshot} from '../finance.mjs';
import {applyFinancialGuard} from '../financial-guard.mjs';

const cwd=fileURLToPath(new URL('.',import.meta.url));
const now=Date.UTC(2027,0,31,21,30);
const snapshot=JSON.parse(execFileSync(process.env.PYTHON || 'python',
  ['-c','import json;from billing_readonly import guard_snapshot;print(json.dumps(guard_snapshot("account-a",'+now/1000+')[0]))'],
  {cwd,encoding:'utf8'}));

test('Python unavailable projection conforms to existing JS usageSnapshot',()=>{
  const parsed=usageSnapshot(snapshot);
  assert.equal(parsed.accountRef,'account-a');
  assert.equal(parsed.charges.quality,'unavailable');
  assert.equal(parsed.payable.value,null);
  assert.equal(parsed.quotas.length,5);
  assert.equal(parsed.updatedAt,0);
});
test('existing JS guard cannot resume with UTC-billing unavailable values',()=>{
  const session={scope:{providerId:'yandex',accountRef:'account-a'},paused:false,setPaused(x){this.paused=x}};
  const result=applyFinancialGuard(session,{paused:false,fence:0,snapshot},{now});
  assert.equal(result.paused,true);
  assert.equal(result.mayRequestResume,false);
});
