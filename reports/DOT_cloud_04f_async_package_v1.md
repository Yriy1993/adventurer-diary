# CLOUD-04F — асинхронное развёртывание полноценного пакета

TASK_ID: dot-cloud-04f-async-package-v1  
TASK_SHA: b709af04834e06594f05677edec5fc4e4181654c (blob 9e4ff7cbb55d91836247208bbba2a92563035f37)  
BASE_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670  
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335 (b275)  
RUN_ID: dot-cloud04f-20270101T200909787Z  
01.01.2027, UTC, ручной старт Юры, AUDIT_ONLY; без bump.
**Итог: DONE — 1/1 полноценный async deployment, ACTIVE, native SELECT1 и schema/PK checks PASS; cleanup PASS.**

## 1. Предварительная проверка

Прочитаны CLOUD_04C_REPORT.md, CLOUD_04D_REPORT.md, ТЗ 04D/04E и [04E DONE](https://github.com/Yriy1993/adventurer-diary/blob/2b42b19d8eb23d0f901a5b634d4e423c981d1be6/reports/DOT_cloud_04e_deployment_diagnostics_v1.md). 04C native correctness 21/21 PASS; 04D локально 174/174 PASS, native benchmark отсутствует (version create 135s timeout). 04E минимальный 191-byte ZIP без зависимостей: async submit 1 s, observed done/ACTIVE 8 s, 5/5 private calls, cleanup PASS; корень прежних ошибок UNKNOWN.

- Cloud Center [statusboard](https://center.yandex.cloud/statusboard/timeline?service=Cloud+Functions&installation=ru), обновление 23:12 МСК: Cloud Functions «Работает»; в доступной истории нет нового инцидента Functions, сохраняется предупреждение ru-central1-b. Не выводим причину прошлых ошибок из зон/статуса.
- Cloud Shell yc 1.57.0 Linux/amd64, авторизация доступна. До create повторно проверены облако cloud-gale-265 / каталог default, полномочия owner, отсутствие публичных inherited bindings.
- Квоты: 1/10 Functions, 0/10 concurrent requests, 0/10 workers, 0/20 GB RAM, 0/2 provisioned; YDB serverless 1/10, storage 1/300 GB, RU/s 0/1000, provisioned 0/1000, schema/min 0/30, day 0/1000; SA 2/100, static/API/authorized keys 0. Billing: 0 ₽ balance, 4000/4000 ₽ grant до 01.03.2027, отображаемое общее 30-дневное потребление 0,0004 ₽.
- Exact baseline: существующие adventurer-diag-function, adventurer-diag-gateway, adventurer-diag-ydb, adventurer-diag-invoker, adventurer-diag-runtime. Снимки по четырём типам содержали точные id/name, отсортированы; исходный список совпал с 04E.

## 2. Полноценный package, не упрощение

Найден сохранённый оригинальный архив 04D `proof.tar.gz` (42 434 bytes, SHA256 `3ce0a44a5229477e10478a1503f4d1b9adbbf8ca273188929fee8c795a3a92ad`, равен SHA в отчёте 04D). Архив включает внешний wrapper и девять исходных файлов, а фактическая deploy-директория содержит те же девять файлов + requirements.txt (137 953 bytes контента, ровно 10 файлов). Оригинальный набор:
`isolated_benchmark.py, benchmark_summary.py, compact_live_probe.py, compact_store.py, compact_service.py, compact_schema.yql, server.py, bootstrap.py, invite_sessions.py, requirements.txt`.
SHA256 агрегата текстового манифеста `sha256sum * | sha256sum` — `448fc5797575dd0735e4ce053ea271d5d7e7c6f3c996b535077712deb1c58a31`: исходная сохранённая deploy-директория, локальная копия и новая private deploy-директория совпали. SHA256 entrypoint `d3b54dbe8f54faa894bb74b3b50225e14053f29f5fd79a46f38ccbe80b2690aa`. Не заменялся минимальным ZIP, не обновлялись зависимости, не менялись исходники. GitHub HEAD base сверён удалённо; контроль содержимого выполнялся по исходному package, а не только по имени ветки.

- Pinned ydb=3.40.1 / PyJWT=2.13.0 / cryptography=50.0.0: в локальном Python 3.12.16 ранее подготовленное окружение с точными версиями; import PASS, compile всех .py PASS, проверка guard disabled/invalid PASS, маршрутизация минимального `prepare` с mock PASS (не native). Cloud Shell Python 3.12.3 не использован как доказательство pinned import, т.к. его системные библиотеки отличаются.
- Существующий runner не имеет отдельного чистого ping: действие `{"action":"prepare"}` выполняет SELECT 1 и предусмотренную им 13-table DDL/12 PK проверку; ожидание ok=true, select1=1, schema_count=13, compact_pk_match=12, trace. Seed создаёт три fixture namespace и не нужен для SELECT1, поэтому не вызывается; независимый synthetic-marker readback требует seed и здесь SKIP. Никаких run blocks или 60-operation workloads.
- Временная **внешняя** оболочка на основе 04D runner, не часть deploy package и не изменение репозитория: заменён только orchestration на async operation + ограниченный prepare, сохранены контролируемые параметры и уборка. Bash syntax PASS; SHA256 wrapper `87d6e3f9651b5c7ae9e97ad47893dfee6905555da65fa6e32f75902384bb540e`.

## 3. Предохранители

Одна DB/FN/SA с префиксом cloud04f-1fc7dcb85d, только synthetic данные. До create exact baseline, проверка сухой cleanup (совпадение всех списков), detached nohup/setsid watchdog и EXIT/INT/TERM/HUP trap, cleanup lock. Watchdog armed 20:15:57 UTC, deadline 20:25:57. Main process timeout 430 s + ограниченная cleanup; каждый cleanup attempt ограничен 135 s, максимум два с паузой, watchdog остаётся при неопределённом create или уборке. Budget до free: даже гипотетические 5×150s×0.25 GiB×6.48/3600=0.3375 ₽, 5×18.97/1e6=0.00009485 ₽, 10×(600+300 cleanup+300 burst) RU×24.64/1e6=0.29568 ₽, резерв 0.02 ₽: **0.65327485 ₽ <1 ₽** (реальный план 1 вызов; не hard cap). [Functions pricing](https://yandex.cloud/ru/docs/functions/pricing), [YDB serverless pricing](https://yandex.cloud/ru/docs/ydb/pricing/serverless), [free tier](https://yandex.cloud/ru/docs/billing/concepts/serverless-free-tier). Не менялись квоты, облачные роли, billing, существующие ресурсы, без public Gateway/WSS/static keys/real saves. SA только scoped ydb.editor на новую DB. Seed сгенерирован внутренне для существующего handler, значения окружения не выводятся в evidence; никаких секретов в GitHub.

## 4. Native deployment и smoke

Ровно один `yc serverless function version create --async` с runtime python312, entrypoint isolated_benchmark.handler, source-path package, memory 256MB, timeout 150s, concurrency1, no-logging, scoped SA и установленными исходным runner env settings; [CLI docs](https://yandex.cloud/ru/docs/cli/cli-ref/serverless/cli-ref/function/version/create). Отфильтрованный submit JSON и ID сохранены отдельно **до ожидания** (также checkpoint в tasks без секретов). Polling read-only `yc operation get`, до 170 s, каждый запрос до 10 s, с 5 s интервалом и проверкой общего deadline. Никаких повторов createVersion.

- 20:15:57 START, watchdog armed, dry cleanup exact PASS и package manifest PASS.
- 20:15:59 DB create start; 20:16:34 DB create end, CLI reported 34s; RUNNING, 10 RU/s, 1073741824 bytes, provisioned 0, endpoint present. Scoped SA db role и отсутствие public IAM проверены.
- 20:16:49 создан Function resource; единственная отправка version create --async.
- 20:16:50 SUBMIT_RC=0, elapsed=1s, operation d4eb22cgnv445djbrdgm (created_at 20:16:50.042Z), done отсутствует / error_code null.
- 20:16:51, 56, 20:17:02, 07, 13, 18, 24, 30 — pending, has_error=false; это не подтверждение FAIL, и не ACTIVE.
- 20:17:35, 41, 47 — pending, has_error=false; 20:17:52 — poll done=true, no error, **63 s** from submit to observation. Server modified_at 20:17:46.937Z, created_at 20:16:50.042Z (разница 56,895 s); не полная клиентская задержка. 
- Независимая version list и version get: **ACTIVE** d4eg950cjv17fps34gf5. Entrypoint isolated_benchmark.handler, python312, memory 268435456 bytes, timeout 150s, concurrency1, no logging, service_account_id ajecr8eu027knptge923. DB access ровно [{role_id:ydb.editor, subject: scoped temporary serviceAccount}]; Function direct access bindings []; scaling policy zone_instances_limit=1, zone_requests_limit=1, provisioned_instances_count=0 (нулевое поле не сериализовано). DB id etn916cghm3u1u06benh, Function id d4ehqvtkebshv2ooa37. Все ограничения проверены до invocation.
- 20:18:03 → 20:18:07: один существующий `prepare`, **exit 0, ok=true, select1=1, select1_ms=24.63, schema_count=13, compact_pk_match=12**, trace errors=[]; SMOKE_PASS, INVOKES=1. Никаких seed, readback marker, benchmark, повторного write или второй попытки. Записан отдельный JSON до уборки. 
- 20:18:07 cleanup start, операция перед удалением done=true/error_code=null.
- 20:18:50 cleanup verified, WINDOW=173 sec, STATUS=0, SCRIPT_EXIT=0; 20:19:40–42 — независимая fresh list по четырём типам, INDEPENDENT_FINAL_PASS.

### Реальные задержки (не benchmark)

| Этап | Наблюдение |
|---|---:|
| Async submit | 1 с |
| Async deployment до observed done | 63 с |
| Provider timestamps interval | 56,895 с |
| First и единственный invocation от CLI | 3814 мс |
| Handler trace elapsed | 2622,34 мс |
| Разница CLI−trace (грубый остаток, не чистая сеть) | 1191,66 мс |
| driver discovery | 717,17 мс |
| session acquire | 11,71 мс |
| transaction / execute_commit | 0,01 / 24,59 мс |
| SELECT 1 (включая вызов SDK) | 24,63 мс |
| 13 DDL | 1649,58 мс суммарно |
| 12 PK describe | 217,15 мс суммарно |

Trace last_stage=describe, op_index=null, errors=[]; query_stats unavailable по ограничению pinned Table SDK. Значения вложенных измерений могут пересекаться; не складывать их как независимую полную latency. Нет серии subsequent, p50/p95 бизнес-операций, cold/warm и per-model RU/GiB·h не измерялись. SELECT1 подтверждён на реальной DB, не mock. Временные id безопасны, секретные параметры в журнал не переносились.

## 5. Cleanup и расходы

**PASS cleanup.** Временные FN, DB и SA удалены. `cleaned.ok` + `cmp before.json after.json` PASS; новое независимое получение четырёх списков в 20:19:40–42 и `cmp before.json independent.json` PASS. Исходные ровно 1 Function, 1 Gateway, 1 YDB, 2 SA, те же точные name/id; новых и поздно появившихся ресурсов на момент независимой сверки нет. `prepare START` ровно 1 по логам. Watchdog допускает отключение только после верификации полного baseline и подтверждённых create. Ресурсы не держались ради ожидания биллинга.

- **Actual observation** после reload панели: баланс 0 ₽, grant 4000/4000 ₽ до 01.03.2027, общее 30-дневное потребление 0,0004 ₽ (до/после одинаково в видимом интервале). Это не точный isolated invoice, возможен лаг.
- **Estimate** для подтверждённого 173s window: 10×(173+300) RU×24.64/1e6=0.1165472 ₽; консервативный один invocation до 150 s×0.25 GiB×6.48/3600=0.0675 ₽, запрос 0.00001897 ₽, резерв 0.02 ₽ → около **0,2041 ₽ до free tier**. Резервный preflight <0.66 ₽ даже при пяти максимальных вызовах. Не hard cap и не измеренный реальный расход RU. 3814 ms клиентской задержки и handler 2622,34 ms не подменяют billed GiB·h.
- **SKIP/unavailable**: точное начисление отдельно по стенду, атрибутированные RU, billed runtime, provider query stats. Не интерпретировать округлённый aggregate как нулевой фактический расход. Из-за короткой пробы и отсутствия отдельной тарификации экономическую модель 04B/04D не пересчитывать.

## 6. Сравнение и решение

04E (191 байт, без зависимостей): async ID через 1 с, observed done за 8 с; 04F (полный пакет из 10 файлов и три pinned зависимости): async ID тоже через 1 с, done через 63 с, реальный handler/SELECT1/DDL/PK PASS. Различия размера, установки зависимостей и SA не позволяют приписать всю разницу конкретной причине. 04D sync timeout 135s не доказывает server FAIL; 04F показывает, что полноценный пакет **в данный момент** успешно разворачивается через async с наблюдаемым provider state. Прежняя причина Unavailable/timeout **UNKNOWN**, устойчивость production не подтверждена. 

**DONE** по критериям 04F: полноценная версия ACTIVE, существующий handler и нативный SELECT1 подтверждены, exact cleanup подтверждён.

Рекомендация: отдельно согласовать повтор **04D native benchmark** с тем же async deployment (не запускать его в 04F), без изменения пакета или расширения permissions/quotas. Сохранить bounded independent blocks, receipt/readback при uncertain commit, разметку query/driver, exact cleanup и предварительный финансовый расчёт. Batch default OFF до появления настоящих per-model измерений и отдельной приёмки. Не считать текущий успех основанием для включения production; отдельный этап финансовой защиты/интерфейса по-прежнему нужен. Поддержку не контактировали.

## 7. Итоговая таблица

| Проверка | Статус |
|---|---|
| Контрольная плоскость, status, IAM, quotas, billing, baseline | PASS |
| Оригинал 04D, SHA, состав, pinned import/handler local (mock) | PASS |
| Dry cleanup, watchdog, EXIT/signal, бюджет, 1 stand | PASS |
| One async createVersion (operation ID + pending → done → ACTIVE) | PASS |
| Function/DB limits, scoped SA, IAM-only, scaling/readback | PASS |
| Existing handler, native SELECT1, минимальная встроенная DDL/PK | PASS, 1/1 |
| Seed/marker readback, 21 correctness, 60-op benchmark, gameplay/MQTT | SKIP по объёму ТЗ; ни одного вызова этих операций |
| Exact cleanup/independent baseline | PASS |
| Billing observation | PASS; точный isolated actual unavailable |
| Причина прежнего сбоя и production readiness | UNKNOWN / SKIP |

Develop `a4ded830f9a9ddfc506c150838df660a1cd1e670`, main `7034b7855d88022cf36abd779d1448f4aaca5335` сверены; runtime, data1–5, BUILD/CACHE, batch default OFF, Codex и расписания не менялись. В репозитории только новый отчёт reports и собственный журнал tasks, без изменения LATEST.
