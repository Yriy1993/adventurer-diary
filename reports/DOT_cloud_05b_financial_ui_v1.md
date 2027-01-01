# CLOUD-05B — компактный интерфейс финансового контроля · b276

TASK_ID: dot-cloud-05b-financial-ui-v1  
TASK_SHA: 67440f8be45d12e9ab09b37971a228c58e365ec9, task blob 4ddae392c8bbe4deb35cae3b7913a4c83a607437  
BASE_SHA: 1b38c3bd50d2fa9701f6ca83fcedd78c1a79d02c  
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335 (b275)  
02.01.2027, ручной старт Юры, AUDIT_AND_DEVELOP. **DONE: локальное демо финансового интерфейса b276, не production, визуальная браузерная приёмка SKIP.** 05A Python guard/schema/defaults неизменны, batch OFF; никаких обращений к облачному аккаунту, provisioning, платежей, YDB/Function/Gateway/MQTT или расписаний.

## 1. Видимый результат и границы

Сверены PROJECT_INSTRUCTIONS, STATE/HISTORY/ROADMAP, CLOUD_05A_REPORT, CLOUD_ARCHITECTURE, текущие netCloudHtml/cloudGuestHtml266, cloud-connect.js, cloud/finance.mjs, session/outbox/mock-provider и 05A client bridge/Python guard.
- Существующая «Сетевая игра → Облако → Я мастер → Yandex Cloud». Компактная карточка **«Квоты и расходы»**, без верхнеуровневой вкладки: статус, к оплате, месячный ориентир, прогноз и asOf постоянно видны; подробности свёрнуты по умолчанию. Внутри — provider/account/period/timezone, начисления, скидки, использованный/оставшийся грант, пять dimensioned consumed/freeLimit/quality, daily/резервы, очередь/поколение, сценарии и действия. Везде маркировка «Демо — не подключено к реальному аккаунту», суммы и действия «демо»; 0 имеет известное качество, unavailable отображается «Нет данных». Оценочный прогноз предупреждает (70/90/100), не является actual или самостоятельным запретом; label сценариев уточняет, что 70/90/100 при цели 50 ₽. 
- Ориентир 50 ₽ (локальная demo конфигурация), ввод 2…1000 ₽, до 2 десятичных знаков, запятая/точка, без negative/NaN/Infinity/exponent. Никаких изменений реального бюджета/тарифа/политики 05A; дневной ориентир min(10, выбранная цель), резерв операции 0.20 ₽ и recovery 1 ₽ — иллюстрации существующей политики. Нет обещания предела PAYG.
- **Я игрок:** отдельная projection только paused/reason/own queue. Никаких account/provider, денег, лимитов, финансовых кнопок в player DOM/передаваемой player projection. Вымышленная локальная модель в одной вкладке, смена демо-роли не является настоящей серверной авторизацией. Настоящая player/GM access control должна проверяться backend, не JS. Cloudflare остаётся future; не выдавать Yandex fixture за Cloudflare. Прежняя схема QR, invite/revoke/preview/confirm, реальные кампании, локальный/MQTT/QR пути не переписаны.
- `cloud/financial-demo.mjs`: локальная in-memory MockProvider fixture с заранее известной вымышленной квитанцией, **submit запрещён**; reused usageSnapshot/assessUsage для presentation, applyFinancialGuard для freshness/critical status, recoverPausedReceipts для bounded receipt-only, CloudSession для явного resume, DurableOutbox для immutable IDs. ProviderId=test (локальная модель Yandex), no endpoint, никаких auth secrets/сырого game contents. Financial policy не переопределяется: небольшая synthetic projected-limit иллюстрация на 05A reserve и target, **не** дублирующий production admission или authority. 
- `sw.fin276.demo.v1:` в sessionStorage: только demo settings, две отдельные outbox scopes, pause/fence, lifetime recovery count. F5 той же вкладки — состояние и очередь сохранены; нет D.S/save, localStorage игровых данных/room credentials, сетевых запросов из demo. Нет записи в чужие namespaces. Corrupt/missing/inconsistent storage fails closed, без очистки. В другой вкладке нет гарантий единого писателя/синхронизации, никакого настоящего бэкенда. Один UI freshness timeout пока панель открыта, без polling/сети; при закрытии/смене роли cleanup, QR input не перерисовывается при lazy import.
- Кнопки: «Приостановить облако», «Проверить квитанции», «Возобновить» (все только демо). Pause reason/fence; stale/unavailable/limit/lost latch, обновление показателей и изменение бюджета **не** снимают pause. Выбранный unknown fixture записывает два устойчивых ID: reply потерян, квитанция доступна для сверки; другое ещё не отправлено. Explicit recovery ≤5 checks суммарно по fixture, точный receipt, отсутствующий остаётся в очереди; без отправки/нового ID. Resume требует подтверждение с fence, freshness, достаточный запас и resolved unknown receipt; повторная проверка непосредственно после локального resume, не flush. Уже полученное/пропавшее не "исправляется" придумыванием успеха. Demo player видит состояние/собственную очередь. Подтверждение не имеет отношения к оплате.

## 2. PWA и релизная проекция

BUILD/CACHE/selftest → 276, loader classic CORE без новых ESM script entries; app6 lazy imports client module. SHELL включает семь точных ESM: contract, finance, session, outbox, mock-provider, financial-guard, financial-demo. В serve.py явный MIME для .mjs (включая Windows). SW activation использует scope-relative absolute URLs вместо сравнения от корня origin, чтобы не выкинуть precache на /adventurer-diary/; no broader cache architecture changes. Controlled CacheStorage test root и Pages subpath, install/activate removes prior/stale cache, offline exact SHA-256 HTML и семи ESM PASS. Реальный ServiceWorker/Chromium offline reload SKIP, controlled model не равен native. 
- Release_guard allowlist уточнён **только** по семи client ESM; b276 требует их в SHELL, запрещает classic CORE/PATCHES и disallowed static dependencies, проверяет lazy entry; b275 не принимает эти файлы, произвольный cloud/ и весь cloud/yandex, reports/tests/tools/secret paths по-прежнему запрещены. 18 guard unit PASS (4 новых), реальная локальная **43-blob Git projection**, включающая исходные runtime файлы 276 и прежний main README (не будущий опубликованный README), проверена staged tree и локальный commit. Это проверка допустимых runtime зависимостей, не перенос в main, не ручная приёмка. Модули 05A Python, data1–5, combat/network runtime (кроме точечного cloud tab mount) и связи не менялись.

## 3. Проверки

| Проверка | Статус |
|---|---|
| Python cloud regressions 04A–05A: 169 (server, JWT, SDK recorder, invites/bootstrap, compact, isolated, finance) | PASS |
| Node cloud/tests/loopback HTTP/WS: 45 (35 прежних + 10 новых finance-demo) | PASS |
| b266 демо (24) + DOM existing actions/QR (34) | PASS |
| b276 реальные обработчики/parsed DOM ordinary clicks (22) | PASS |
| b276 controlled SW offline root и Pages subpath (2) | PASS |
| release guard (18, 4 новых), exact staged/committed projection 43 blobs | PASS |
| Syntax changed JS/MJS, Python syntax, BUILD/CACHE/precache, base diff and tree | PASS |
| Реальный Chromium 390/1280, геометрия/no overlap, screenshots, native SW/F5/selftest browser | SKIP |
| Actual provider/billing/native guard, live MQTT, production provisioning, full game regressions | SKIP по объёму ТЗ |

Всего **314 успешных проверок** (169+45+24+34+22+2+18, не уникальное покрытие; 38 новых: 10+22+2+4). Тесты: `cd cloud/yandex && python -m unittest -q test_server test_jwt_handler test_sdk test_invite_sessions test_bootstrap test_compact test_isolated_benchmark test_financial_guard` (pinned 04F deps), `node --test cloud/test.mjs cloud/test-financial-guard.mjs cloud/test-financial-demo.mjs cloud/yandex/test_adapter.mjs cloud/yandex/test_https_adapter.mjs cloud/yandex/test_native_ws.mjs`, `node tools/test-b266-cloud.js`, `NODE_PATH=<linkedom> node tools/dom-b266-cloud.js`, `NODE_PATH=<linkedom> node tools/dom-b276-finance.js` (Node 24.24 + lazy module loader), `node tools/test-b276-offline.js`, `python tools/test_release_guard.py`. Новые тесты добавлены в реестр (последняя full game suite b275 сохранена как историческая). Финальный адресный повтор 10/22/2 после уточнения подписей сценариев PASS. Новые проверки: master/guest privacy, quota/forecast threshold + stale/unknown, zero vs missing, input, storage collision/corrupt, disconnect/no replay, fence/confirm/cancel, F5 fresh instance from same demo storage, exact bounded receipt; DOM обычные клики и существующий QR flow, no real save/network calls. 
- Chromium: wrapper `/usr/bin/chromium` target absent, Playwright headless shell missing; официальный download returned HTTP403. Облачный браузер на локальный loopback server получил ERR_CONNECTION_REFUSED, дальнейшее действие security policy denied; не обходили ограничение, server stopped. `tools/browser-b276-finance.js` exit77 (SKIP). Пользователь уведомлён сразу. Скриншоты не создавать фиктивно. Для повторной ручной/CI проверки с доступным Chromium: `CHROMIUM_EXECUTABLE=<path> FINANCE_SCREENSHOT_DIR=<out> node tools/browser-b276-finance.js` (isolated context, loopback only, external blocked); 390/1280, реальные клики, role/QR/F5/offline, screenshot optional. Внешний визуальный layout не обещан.
- Ручная приёмка: открыть сетевую игру → «Облако» → «Я мастер» → «Квоты и расходы»; развернуть подробности, сменить ориентир и сценарии («Прогноз 55 ₽» не блокирует сам по себе, «Нет данных» блокирует, обычные данные не снимают pause, «Ответ потерян» блокирует до проверки квитанций); нажать resume → отмена → подтверждение; переключить «Я игрок» и убедиться, что есть только статус и своя очередь, нет денежных значений. F5 в той же вкладке и проверка мобильной ширины; не подключаться к реальному аккаунту.

## 4. Следующий небольшой read-only provider adapter (проект, не реализация)

Официальные источники на 02.01.2027 (без account requests):
- [Billing usage guide](https://yandex.cloud/ru/docs/billing/operations/get-charges-via-api) / [GetBillingAccountUsageReport](https://yandex.cloud/ru/docs/billing/usage/api-ref/grpc/ConsumptionCore/getBillingAccountUsageReport) — серверный gRPC ConsumptionCore, scope полного billing account, unfiltered totals с cost/credit_details/expense и currency; минимум billing.accounts.viewer, не editor/owner. cost до кредитов, monetary_grant_credit отдельно, discount = только доказанные остальные credit components, signed Decimal; expense provider field, **не вычитать грант повторно**. Docs example credits negative; формулы в двух секциях описаны неодинаково, использовать сообщённый expense и проверить consistency, не угадывать sign. Предварительные суммы могут корректироваться; финал рассчитывается до 7 дней после отчётного периода. [BillingAccount.Get](https://yandex.cloud/ru/docs/billing/api-ref/grpc/BillingAccount/get) balance ≠ grant remaining. Если нет авторитетного отдельного grant remaining, unavailable, не исходный grant минус общие expenses.
- [GetSKUUsageReport](https://yandex.cloud/ru/docs/billing/usage/api-ref/grpc/ConsumptionCore/getSKUUsageReport): pricing_quantity + sku.pricing_unit/id/service_id. Verified allowlist SKU and units (e.g. 1m*request, GiB·h, 1m*request_unit), exact decimal conversion, полный account, coverage и absence distinguished from actual zero. [Free tier](https://yandex.cloud/ru/docs/billing/concepts/serverless-free-tier) агрегирован по billing account, не campaign. No invented RU, не делить ₽ на тариф при free tier/discount. Storage 1GiB-month → только доказанно эквивалентные GiB·h текущего периода. Metadata/GetUsage помогает разрешить SKU — read-only. Документация start/end UTC inclusive, часы/минуты игнорируются при minimum daily granularity. 05A local UTC+03 **не** переносить молча на API; нужен явный normalized period coverage, timezone/reconciliation check.
- [Monium export](https://yandex.cloud/ru/docs/monium/operations/metric/get), [Functions metrics](https://yandex.cloud/ru/docs/functions/metrics), [YDB metrics](https://yandex.cloud/ru/docs/ydb/metrics), [Gateway metrics](https://yandex.cloud/ru/docs/api-gateway/metrics) — folder monitoring.viewer, конкретные ID/units, read only. 04G RU 0 series ⇒ missing; coarse repeats, aggregate duration not billed runtime. Metric actual observed ≠ billed actual, no proxy RU or per-model cost, distinguish stale partial coverage. 
- [gRPC API limits](https://yandex.cloud/ru/docs/billing/usage/api-ref/grpc/ConsumptionCore/index): 1 request/min per IP; future server cache/single-flight and bounded backoff, account-level shared meter, report timestamp vs fetchAt/coverage/watermark, never turn delayed day aggregate into fresh 5m actual. Critical unknown/stale remains fail closed with existing 05A policy; if actual source cannot satisfy 300s freshness, separately согласовать lag-aware strategy + worst-case reserves/coverage. No relaxed defaults. No automatic polling scheduled here.
- Service-side short IAM token/metadata identity and minimum scoped roles only; no secrets/credential returned to PWA/player, verified account ownership; account full aggregates GM only. Forecast separate estimate with provenance/assumptions, otherwise unavailable. Budget notifications [описание](https://yandex.cloud/ru/docs/billing/concepts/budget) alerts, not cap; exposure pre-admission, storage, egress, logs, lag, high cardinality and multiple clouds remain residual risks. 
- Предложение отдельного CLOUD-05C: local adapter parser fixtures for GetBillingAccountUsageReport and GetSKUUsageReport; mappings discount/credits/expense, missing/zero, SKU/unit, period inclusive UTC & timezone, decimal, rate/lag/stale, partial scope auth; затем только по отдельному разрешению один IAM read-only verification against real aggregate, no provisioning, no write, no actual credentials in client. Native financial guard and physical Gateway stop proof separate. Never claim right to charge or guaranteed financial ceiling.

**Итог:** локальные функциональные проверки пройдены, сборку публиковать только в develop. Визуальный browser SKIP, реальный провайдер не подключён, 05A native scope не меняется. 

## 5. Публикация и SHA

Develop **650483b370f797dab23c813245b883e070024297**, parent 1b38c3bd50d2fa9701f6ca83fcedd78c1a79d02c, tree f96262e0f7192f90ab95f2493d7984bd5f504a45; один checked fast-forward expected base, force=false. Remote tree recursive 325 blobs совпадает с локальными hashes, missing=0; base 319 blobs: 6 new, 16 modified, 303 unchanged. Main independently verified unchanged 7034b7855d88022cf36abd779d1448f4aaca5335. Статический projection proof локальный tree e3a61c54d236122bc7f170ca92178d3a26989ef3, локальный commit 55c0dc2a352d289590f9b709dcfe6551ac36baae (43 blobs, guard PASS staged+committed; не опубликован и не является main). BUILD/CACHE 276, no data1–5, server guard/defaults unchanged. 

Изменённые файлы (22):
- `STATE.md` — 34f21e148e904090bc83e36c7a6935778d3a7dd3
- `serve.py` — 5077d94384ad14fa75c4568205fc6701946f394b
- `TEST_REGISTRY.md` — f43a6f3e93e4d6f9e47287544ed8a6211892e3c9
- `app6.js` — 2ad60f1c5044826a274a758415097ccfab0e39ec
- `sw.js` — cee92ce524ea64717c05693c62d1e143450a40e2
- `index.html` — 6722c7d9f87dcf062d95d7f252a0c30ba19aaea1
- `CLOUD_05B_REPORT.md` — 717823cf5e90d91937201126b20427b19be26b64
- `style-add.css` — 32a92cb83aad4cd8f0341c24f61e959adc32d08e
- `README.md` — a4affb93c407509c8dc56675f44bd2815cdbc3f4
- `ROADMAP.md` — f0bd227baaf78ffecd5429bfc134903587a61cb1
- `RELEASE_CHECK.md` — 6aec1670a05014f6a1cc83edefded99f1bf3f2de
- `HISTORY.md` — 143a5decf3489351c954ae3d81881b2f0a0ab879
- `cloud/financial-demo.mjs` — 0e57ae0abe05eda1c22d3ace72275bea4a3009e6
- `cloud/financial-guard.mjs` — 3b44c902b30264a2dc8b36ad99c303b228cdf019
- `cloud/test-financial-demo.mjs` — 072bf98d11eb332f08e5d3333a1f3b6142801a20
- `tools/dom-b276-finance.js` — 7e87a58fa4c3fbb4e1ed83b0de397aff7064ceb3
- `tools/release_guard.py` — 069527ab73b7f73e95adc43c69cf03e262cc9c46
- `tools/browser-b276-finance.js` — 81869085d632412e720d8c7c02ddda2816b7350e
- `tools/test-b276-offline.js` — 2da9fdad639845cf1299c15225180deeb2f445ea
- `tools/selftest.js` — 0eb14a6b5c0b49148b458f97f7d434d94f54ba1f
- `tools/test-registry.json` — d229b744d085b8712f2780030f61db2f4008c09f
- `tools/test_release_guard.py` — 42041d39ea6f4cc51ddeacfe581f6e8b3deb5d01

[Отчёт develop](https://github.com/Yriy1993/adventurer-diary/blob/650483b370f797dab23c813245b883e070024297/CLOUD_05B_REPORT.md). Реальная визуальная проверка **SKIP**, no screenshots; приложен воспроизводимый browser test. No production/account API calls or payment. 
