# CLOUD-04G — native benchmark: частичный результат, BLOCKED

TASK_ID: dot-cloud-04g-native-benchmark-v1  
TASK_SHA: 57aa3bba538635bd57adcc7feb525415f5f41c55 (task blob 71e0db75941e8c9f4c681871d56019234a1c8359)  
BASE_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670  
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335 (b275)  
RUN_ID: dot-cloud04g-20270101T203315638Z  
01.01.2027, UTC; ручной старт Юры, AUDIT_ONLY. **BLOCKED: native JSON 30/60, ConnectionLost на начале второго блока; остальным моделям записи не отправлялись. Независимый partial readback PASS, exact cleanup PASS.**

## 1. Предварительные проверки

Прочитаны исходное [ТЗ 04D](https://github.com/Yriy1993/adventurer-diary/blob/tasks/tasks/dot/TASK_dot-cloud-04d-isolated-benchmark-v1.md), [CLOUD_04D_REPORT](https://github.com/Yriy1993/adventurer-diary/blob/a4ded830f9a9ddfc506c150838df660a1cd1e670/CLOUD_04D_REPORT.md), [04F DONE](https://github.com/Yriy1993/adventurer-diary/blob/4c32a3a25348a5bedce90ebdb197a48c30e2171b/reports/DOT_cloud_04f_async_package_v1.md) и исходники runner/summary/test_isolated_benchmark.py. Не повторялись 21 native correctness 04C, 174 общих регрессий 04D и игровые тесты.

- Локально повторён **existing isolated benchmark rehearsal 5/5 PASS**: strict action/disabled guard, out-of-order no write, simulated lost commit + receipt/no replay, partial summary never PASS, полный recorder 60/60 на каждую модель + fresh full readback; recorder SDK sequential 500 vs batch 340. Это локальное подтверждение, не native экономия. Bash syntax PASS; pinned ydb=3.40.1, PyJWT=2.13.0, cryptography=50.0.0, import PASS. Команда из cloud/yandex: `PYTHONPATH=<pinned-deps> PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v test_isolated_benchmark`. 
- Неизменные 9 source files + pinned requirements.txt, 10 файлов, манифест `sha256sum * | sha256sum` **448fc5797575dd0735e4ce053ea271d5d7e7c6f3c996b535077712deb1c58a31** совпал локально, в сохранённом Cloud Shell пакете и в actual deploy directory. Никаких изменений пакета/зависимостей. Временная внешняя оболочка (на основе проверенной 04F async и оригинального хвоста 04D) SHA256 ea73b42e1b5ea121634de8b1904504a0ccc435f54e867db03884f9b2d38bad19; исправлены ошибки подготовки оболочки до create, никаких облачных запросов записи при этих исправлениях. 
- [Statusboard](https://center.yandex.cloud/statusboard?service=Cloud+Functions): обновление 23:19 МСК, Cloud Functions «Работает»; сохраняется предупреждение ru-central1-b, не доказанная причина ConnectionLost. Доступ Cloud Shell/IAM подтверждён: cloud-gale-265/default, owner user binding, folder bindings пусты; ни одного inherited public binding. 
- Квоты до create: Functions 1/10, concurrent requests 0/10, workers 0/10, RAM 0/20 ГБ, provisioned 0/2; YDB 1/10, storage 1/300 ГБ, RUs 0/1000, provisioned 0/1000, schema/min 0/30, day 0/1000; SA 2/100, static/API/authorized keys 0. Billing: balance 0 ₽, grant 4000/4000 ₽ до 01.03.2027, общее 30-дневное потребление **0,00052 ₽**, в предыдущем отчёте было 0,0004 ₽; разницу нельзя приписать конкретному запуску.
- Exact baseline (read-only fresh snapshot четырёх типов и IDs), совпадает побайтно с baseline 04F и непосредственно перед текущим create: 1 Function adventurer-diag-function, 1 Gateway adventurer-diag-gateway, 1 YDB adventurer-diag-ydb, 2 SA adventurer-diag-invoker, adventurer-diag-runtime.

## 2. Bounded plan / safety

Один IAM-private временный стенд cloud04g-b8d0c6f815, план 9 calls: prepare, seed, JSON 0/1, sequential 0/1, batch 0/1, fresh readback; 20s паузы между моделями, 30 logical ops/block, 60/model. 55s CLI на invocation (+5s kill grace), handler guard 45s, Function hard limit 150s; worst billed runtime 1350s. Full plan допускается по расчётной стоимости и укладывается в обычное наблюдаемое время, но не гарантирован по worst-case wall time: общая отсечка важнее полного числа блоков. Внешний timeout `timeout -k 285s 575s bash benchmark.sh <folder> confirmed-cloud04g-test`, watchdog активное окно 600s, максимум две ограниченные cleanup попытки; до каждого вызова checktime>60s. Независимый detached watchdog и EXIT/signal cleanup по точным именам, dry cleanup exact PASS до create. Отдельная проверка pre-create exact snapshot; no retries/second stand. На ответе handler ok=false остановка всех дальнейших workload; допускается один independent readback после проверки DB RUNNING/FN ACTIVE. При неизвестном результате CLI ни повторного write, ни второго стенда.

Preflight budget BEFORE free tier: 9×150×0.25×6.48/3600=0.6075 ₽; 9×18.97/1e6=0.00017073 ₽; 10×(600+300 cleanup+300 burst)×24.64/1e6=0.29568 ₽; reserve 0.02 ₽ → **0.92335073 ₽ <1 ₽**, not hard cap. [Functions pricing](https://yandex.cloud/ru/docs/functions/pricing), [YDB](https://yandex.cloud/ru/docs/ydb/pricing/serverless), [burst](https://yandex.cloud/ru/docs/ydb/concepts/serverless-and-dedicated), [free tier](https://yandex.cloud/ru/docs/billing/concepts/serverless-free-tier). No public Gateway/WSS/static keys/real saves; no altered billing/quotas or existing resources.

## 3. Native deployment and execution

20:36:41 START, watchdog deadline 20:46:41; dry cleanup exact PASS, package hash PASS. DB create 20:36:43–20:37:10, CLI 26s; DB etnm07s449nuahijaujo RUNNING, 10RU/s, 1073741824 bytes, throttle true, provisioned 0, grpcs endpoint. Temporary SA scoped ydb.editor **only** on temporary DB; Function IAM direct bindings []. Function d4e9gsqhe6b8743i7sm2 created 20:37:26. Exactly one `yc serverless function version create --async` (python312, isolated_benchmark.handler, 256MiB, 150s, concurrency1, no-logging, narrow SA). Submit RC0 1s, 20:37:27 operation **d4e2u6qrijf6tdgprtqg**, saved before waiting to operation.id and tasks checkpoint a919605ee657a1d17299a972820574641d0fcf1e. No submit retries. Poll every5s with bounded 170s, pending through20:37:56, done=true/error_code null/has_error=false at20:38:01; VERSION_DONE at20:38:02 **36s** from submit command (provider modified_at 20:38:01.129Z vs created_at 20:37:27.133Z ≈34s). Independent version list/get ACTIVE d4ed5333364c8vbi6iet, correct runtime, entrypoint, memory, timeout, concurrency, disable logs, service account. Scaling readback exactly one tag $latest, zone_instances_limit=1, zone_requests_limit=1, provisioned 0 (absent zero field). 
   
| Call | UTC interval | CLI elapsed ms | handler trace ms | CLI − trace ms | driver discovery ms | Result |
|---|---|---:|---:|---:|---:|---|
| prepare |20:38:13–20:38:20|7845|6796.60|1048.40|5129.82| PASS SELECT1 27.8ms, 13 DDL/12 PK |
| seed |20:38:21–20:38:27|5895|4942.13|952.87|3680.31| PASS all 3 namespaces |
| JSON block0 |20:38:27–20:38:30|2783|1957.72|825.28|88.10| PASS 30/30 |
| JSON block1 |20:38:31–20:38:37|6591|5572.65|1018.35|4335.92| FAIL ConnectionLost, completed=0 |
| independent readback |20:38:38–20:38:40|1889|1069.09|819.91|151.77| PASS read-only partial state |
| sequential block0/1, batch block0/1 |—|—|—|—|—| SKIP per failure guard |

All five CLI invokes returned parseable handler payload, four ok=true, one ok=false; no repeated invocation. Exact failure in native Function: JSON block1, op_index=30 (31st logical operation), stage prepare_query, error_type ConnectionLost, stage elapsed185.16ms, trace elapsed5572.65ms; precondition prior state counter/revision/cursor5, receipts5, requests30. Discovery took 4335.92ms in failing call vs 88.10ms prior block. Successful precondition readback (327.51ms), session acquire aggregate285.14ms, prepare_query aggregate212.46ms with 3 attempts logged including precondition, transaction 0.02ms, execute_commit precondition14.95ms. Business-stage attempts two prepare_query calls totaling185.19ms, session acquire 0.08ms; **zero completed business statements/SDK executes in block1 according to recorder**. The error arose within Function's YDB SDK, not a browser/owner connection reset. Exact underlying network/provider/SDK reason UNKNOWN. Transient errors are plausible; neither broader cloud outage nor throttling nor batching defect established. Owner was immediately notified; later expressed permission to retry connection drops, but this was an internal service failure and the already-cleaned stand cannot be resumed; no automatic rerun / new stand under this ticket.

## 4. Native partial comparison and evidence

JSON block0, 30 successful HTTP-equivalent logical response records. Min 52.75ms, p50 **54.35ms**, p95 **66.94ms**, mean57.18ms, max106.55ms, first106.55ms, subsequent mean55.48ms. Business wall1715.89ms, outside-samples0.56ms, handler1957.72ms, client2783ms; residual client−handler is not pure network. Logical statements60 (30 read,30 write), SDK executes60, logical read/write value bytes73931/76800 (not wire bytes). Business stage calls/ms: execute30/671.93, execute_commit30/961.71, prepare_query60/42.44, session_acquire30/1.36, transactions30/0.13; true execution/commit intervals may nest, do not aggregate into independent latency. All trace stages include precondition/driver/auth; business metrics only successful block. First is first measured operation, not a proven cold start. Prepare SELECT1 execute_commit27.75ms, total DDL1489.63ms, describe99.07ms; seed JSON102.39ms/compact sequential813.26ms/compact batch345.66ms are non-comparable fixture setup, not business benchmark. No live sequential or batch business measurements. JSON old path performs auth and admission in document transaction; compact separate admission and repeat control in business. This difference is intended existing path comparison, not purely storage query latency. Scope check, normalized only accountRef for synthetic responses; no matching 60 pairs available.

Independent fresh readback after failed workload was allowed **only read-only**, confirmed:
| Mode | counter | revision | cursor | requests | receipts | evidence |
|---|---:|---:|---:|---:|---:|---|
| JSON |5|5|5|30|5|operation-0…4, all same_digest=true |
| sequential |0|0|0|0|0|seed only, zero workload |
| batch |0|0|0|0|0|seed only, zero workload |

No operation-5 receipt, no unexpected added state; completed prefix retained. Full expected counter/revision/cursor=10,60 requests,10 receipts each not reached; summary `equivalent=false, matched_responses={sequential:0,batch:0}, fresh_readback=false`. This **does not mean response mismatches** were observed or readback invocation failed; incomplete dataset means equivalence not proven. The 30 JSON normalized responses SHA256 f0a366bff72232677d6c0ba97b9cd5549574b8e26cf884877b639b4493a7c26d. External summary and block files retained privately before subsequent calls; evidence SHA256:
- prepare.json 5f222577ecb72cdcf0d651dfd35c53dda351560a7d50aa0b3a8726c50ad5b61e
- seed.json 5f9da9b59b261a54fa932d9eb3fd45a5c254b04379c69ebfe6e64b909c13e5c6
- block-json-0.json 74d4d121e4348d5658117abc6a769efa7c8654ec290ebf7c79507583c1d7a4b1
- block-json-1.json aa40b27773a4bfb921d33cb428a13ef62c59a6e1b0ac543121fea4706b695189
- readback.json eee3ffe3e82e1f0001aa8878a1ccfba9c7854fa6cb97ce3f913f21c229c4e088
- summary.json 9ab17c87c00027ee95f58521cf828269e792485e4b2cb7ee725e341944c4d206

## 5. Cleanup, observed metrics, actual vs estimate

20:38:40 cleanup initiated; async operation before deletion done=true no error; 20:39:23 WINDOW=162s, CLEANUP verified exact PASS, STATUS=1 SCRIPT_EXIT=1 (workload failure, not cleanup error). No second stand or failed workload retry. `cleaned.ok` + `cmp before.json after.json` PASS; 20:39:43–45 independent new exact list on Function/Gateway/YDB/SA, `cmp before.json independent.json` PASS. All temporary resources removed, watchdog disarmed after exact baseline and acknowledged creates. Existing resources intact; no provisioned resources left.

[Monium API](https://yandex.cloud/ru/docs/monium/operations/metric/get) read-only after cleanup, interval 20:36:41–20:40:39 UTC, exact DB/FN IDs and service labels, downsampling maxPoints80, all HTTP200; IAM token ephemeral not saved. 
- YDB api.units.consumed_per_second and api.units.consumed_by_method_per_second **0 series (SKIP, not zero RU)**. database_size one series 14 sampled 15s points, 0/NaN, no reliable metered storage cost. 
- Functions functions_finished one series, 14 timestamps with values 5 and 5 repeated in coarse interval; functions_sum_duration one series with repeated raw 20.896027148, rest NaN. Version ID matches deployed version; aggregation coarse, cannot assign to model or derive reliable billed GiB·h, no sum of repeated gauge values. [Function metrics](https://yandex.cloud/ru/docs/functions/metrics), [YDB metrics](https://yandex.cloud/ru/docs/ydb/metrics). SDK query stats SKIP/unavailable: pinned Table SDK returns ResultSets only. No session separation to compare 3 models, no successful sequential/batch windows, no substitute proxy as actual.
- Billing before/after reload: balance 0 ₽, grant 4000/4000 ₽, 30d aggregate 0.00052 ₽. Detail: product aggregate Function runtime 0.01 GiB·h (rounded across all functions), YDB RU 0.00 million (rounded), total due 0.00 ₽, consumption covered by discount, Monium logs 0.00052 ₽ total. Resource view lists exact temporary FID d4e9gsqhe6b8743i7sm2 with displayed consumption/discount/due 0.00 ₽; exact temporary DB ID not visible therein at check. This is **not** per-model RU or billed GiB·h; provider lag/rounding, free tier, other resources; no resources held awaiting billing. 
- **Estimate** with 162s verified stand window, max 5×150s rather than observed runtime: 10×(162+300) RU×24.64/1e6=0.1138368 ₽, 5×150×0.25×6.48/3600=0.3375 ₽, 5×18.97/1e6=0.00009485 ₽, reserve0.02 ₽ → **0.47143165 ₽ before free tier**; not actual isolated invoice or hard cap. Conservative capacity + burst proxy and full billed runtime ceiling, not charged RU.

## 6. Recommendation and economics

Retain previous CLOUD_04B/04D model: native JSON 30 samples p50 54.35ms close to previous 52.70ms; prior compact seq median185.21ms from 04B fixture not a comparable 04G measurement. No proof real batch speedup or cost reduction; local 500→340 recorder counts not RU. Keep existing JSON reference/working path, sequential as unproven candidate, production batch default OFF, no architecture migration from this result. Do not iterate more automatic benchmark runs. If future owner explicitly chooses fault investigation: preserve fresh driver + connect/precondition separation, inspect native ConnectionLost/request IDs with provider/support before any new stand, clarify exactly which safe read steps may be retried; no repeated unknown commits. Main priority now **финансовая защита**: separately approved application-level rate limits and admission, budget alerts (not hard cap), capped serverless settings, mechanism to stop exposure quickly, transparently surface usage; no public Gateway stop or production change here. Robust receipt-based idempotent retry design important for production but not part of this audit. Goal 50 ₽/month remains estimate, not guaranteed ceiling. 

Previous model retained (7h, 8 participants; normal E3360 P5880 0.3s/function 11 RU/function; active E20160 P8400 0.5s, 30 RU; F=E+ceil(5%E)+680+P, G=F+3368; 256MiB; cost before grant):
| 7h sessions/month | ordinary pre-free ₽ | ordinary full free ₽ | active pre-free ₽ | active full free ₽ |
|---:|---:|---:|---:|---:|
|1|6.20|0.00|34.52|0.00|
|4|24.81|0.00|138.09|69.70|
|8|49.62|1.09|276.18|178.27|

Actual monthly scope includes aggregate free tier, other services/traffic/backup, consumption and billing delays. [Budget](https://yandex.cloud/ru/docs/billing/concepts/budget) alerts do not constrain actual spend. Need separate financial safety stage irrespective of benchmark outcome.

## 7. Acceptance

| Test | Result |
|---|---|
| Local isolated runner rehearsal 5/5, hashes/pinned dependencies | PASS |
| Current access/status/IAM/quota/billing, exact baseline | PASS |
| Dry cleanup, detached watchdog, safety budget, one async deployment | PASS |
| ACTIVE independent readback/limits, SELECT1/13 DDL/12 PK, seed | PASS |
| JSON block0 / JSON block1 | PASS 30/30 / FAIL 0/30 ConnectionLost |
| Other four business blocks, 60-response equivalence | SKIP / NOT PROVEN |
| Partial fresh readback and receipts (5/5 expected prefix) | PASS |
| Full fresh readback and comparable native latency | BLOCKED |
| Per-model RU/GiB·h/query stats | SKIP/unavailable |
| Exact cleanup/independent baseline/billing observation | PASS |
| Full benchmark ticket | **BLOCKED** |

Main/develop unchanged (remote SHA independently verified); no runtime/data1–5/BUILD/CACHE changes, no Codex/live MQTT/schedule changes, no production provisioning. Report and own run journal only; no LATEST edits. 
