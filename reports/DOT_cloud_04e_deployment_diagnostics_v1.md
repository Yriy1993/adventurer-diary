# CLOUD-04E — диагностика развёртывания Cloud Functions

TASK_ID: dot-cloud-04e-deployment-diagnostics-v1  
RUN_ID: dot-cloud04e-20270101T195053772Z  
TASK_SHA: 0104ccc34b9aa3ae0290da60aa157a55b1b52204  
BASE_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670  
Дата: 01.01.2027, UTC; b275 без bump; AUDIT_ONLY.  
**Итог: DONE / PASS минимального native deployment и 5/5 private IAM invocation.** Причина прежних сбоев 04C/04D остаётся UNKNOWN; проверка не заменяет native benchmark и не подтверждает production reliability.

## 1. Предварительная диагностика

Прочитаны CLOUD_04C_REPORT.md, CLOUD_04D_REPORT.md и [отчёт 04D](https://github.com/Yriy1993/adventurer-diary/blob/187df2ccb469850a413d4392a4be387398a89b1d/reports/DOT_cloud_04d_isolated_benchmark_v1.md).

| Наблюдение | Результат |
|---|---|
| 04C, 01.01 около 03:07:54 UTC | Unavailable, request ID b9fa7913-e682-4ad3-ac27-4c449e312a7a; invocation не состоялись. Ранее были ConnectionFailure/ConnectionLost. |
| 04C, 19:20:43–19:22:57 | На повторной проверке версия развернулась, SELECT 1 16,53 мс, 13 схем / 12 PK, native correctness 21/21. Связь прервалась на отдельном этапе; 60 измерений по модели не получены. |
| 04D, 19:38:47–19:42:43 | Стенд cloud04d-504e6443ef: создание версии остановилось по локальному таймауту 135 с (exit 124), stdout пуст, operation ID не получен; 0 native invocation, cleanup подтверждён. Это клиентская граница ожидания, не доказательство серверного FAIL. |
| Официальный [statusboard](https://center.yandex.cloud/statusboard/timeline?service=Cloud+Functions&installation=ru), 19:51 UTC | Cloud Functions в состоянии «Работает», как и YDB, IAM, Gateway. Нет видимого инцидента Functions за 31.12–01.01; последнее показанное событие 24.11.2026. Сохраняется предупреждение о ru-central1-b; привязка прошлой ошибки к зоне не подтверждена. |
| Cloud Shell | Авторизация действовала; yc 1.57.0 Linux/amd64, python312 присутствует. Help подтверждает `version create --async`; это опция создания версии, не асинхронный invocation. |
| Регион | Российская инсталляция ru-central1; `yc config get region` пуст. Compute зоны a,b,d,e,f,k UP, c DOWN; не доказательство размещения Functions в какой-либо зоне. |
| Права и лимиты | Owner на облако, нет локальных folder bindings, нет публичного наследования. Functions 1/10; concurrent 0/10, workers 0/10, memory 0/20 GB, provisioned 0/2; IAM SA 2/100, новых ключей нет. |
| История / аудит | `function list-operations` для удалённых функций 04C/04D: not found; в folder operations релевантных записей не найдено, Audit Trails 0; не включались. Прошлые CLI traces 04C/04D не доступны в текущем Shell. Request ID не является operation ID. |

Прерывание рабочей сессии Dot до изменения облачных ресурсов было сообщено владельцу; продолжение явно разрешено. Read-only preflight повторён в 19:59 UTC. Ресурсы исходного каталога: один Function adventurer-diag-function, один Gateway adventurer-diag-gateway, одна YDB adventurer-diag-ydb, два SA adventurer-diag-invoker и adventurer-diag-runtime. Снимки содержат имена и идентификаторы; сравнивались как отсортированный JSON, а не только количество. После возобновления список совпал.

## 2. Предохранители и эксперимент

Ровно один новый временный Function `cloud04e-291add76e6-fn`, без YDB, Gateway, WSS, SA, ключей, реальных данных, внешних зависимостей. Не предоставлялся публичный доступ; bindings функции [] и наследование проверено заранее. Python 3.12, 256 MiB, 10 s, concurrency 1, provisioned 0 (list-scaling-policies []), logging disabled; после создания версии все параметры прочитаны обратно и проверены до invocation. JSON-ответ фиксированный `{"ok":true,"diagnostic":"cloud04e"}`; локальная проверка handler PASS. ZIP 191 байт, SHA256 `9e07a5df0119d7bfad166cfb6956d826937f3a7bb49c38f132b6d074ae3c52c7`.

До create:
- exact baseline и dry cleanup (сверка повторного снимка без удаления) PASS, bash syntax PASS;
- независимый detached watchdog через nohup/setsid проверен сначала на sleep 5; для стенда PID=PGID=SID=28608, 430 s до отдельной ограниченной уборки, exit/signal trap, cleanup lock. Watchdog не отключался после успешной основной уборки;
- внешний timeout 350 s с отдельным запасом на cleanup, polling не более 150 s + ограниченный текущий запрос, cleanup timeout 165 s; фактическое окно создания/удаления 34 s, значительно ниже 600 s;
- бюджет до 5 вызовов по 10 s и 256 MiB, оценка <0,05 ₽ даже без free tier, не жёсткий финансовый cap; не менялись роли, квоты, биллинг и существующие ресурсы.

## 3. Native deployment: реальные результаты

Все времена UTC 01.01.2027. CLI exit codes приведены по фактически наблюдавшемуся журналу Cloud Shell.

| Время | Этап / evidence |
|---|---|
| 20:01:24 | DRY_CLEANUP_OK, пакет готов; бюджет подтверждён. |
| 20:01:25 | WATCHDOG_ARMED; create Function exit=0, elapsed=0 s (секундная точность), id d4eknhmk2gcj8mjpsgre. |
| 20:01:26 | IAM bindings []; единственный `yc serverless function version create --async`. |
| 20:01:27 | SUBMIT_RC=0, elapsed=1 s; operation ID d4esvi8q01f3cfjr4kd8; done отсутствовал (pending). |
| 20:01:28 | Read-only poll: done отсутствовал, error_code null. |
| 20:01:34 | Read-only poll: done=true, error_code null; elapsed=8 s с начала submit. Server timestamps created_at 20:01:27.142Z / modified_at 20:01:28.557Z (разница 1,415 s; не время от команды до наблюдения). |
| 20:01:34–35 | Readback: version d4e9d3ao6pgvltgskv8t ACTIVE, runtime python312, memory 268435456 bytes, execution_timeout 10s, concurrency 1, service_account_id null, log_options.disabled true, scaling policies []. PRIVATE_ACTIVE_LIMITS_OK. |
| 20:01:36–39 | 5/5 последовательных private IAM invocation через CLI, все rc=0 и точный фиксированный ответ. |
| 20:01:39 | INVOKES_PASS, EXIT=0; перед удалением operation done=true, version ACTIVE. |
| 20:01:59 | EXACT_BASELINE_RESTORED, SCRIPT_EXIT=0. |
| 20:02:11–14 | CLEANUP_PASS и INDEPENDENT_FINAL_PASS: дополнительный свежий список по четырём типам ресурсов полностью совпал с исходным. Запрос operation после удаления: NotFound (function d4eknhmk2gcj8mjpsgre not found). Это ожидаемая недоступность операции удалённой функции, не ошибка deploy; request ID e58dde4d-f4f5-4bd8-a648-8cf2a4fc6a87. |

Latency, end-to-end CLI включая клиентский overhead, не серверное billed runtime:

| Вызов | мс | Результат |
|---|---:|---|
| Первый | 649 | PASS |
| 2 | 581 | PASS |
| 3 | 571 | PASS |
| 4 | 564 | PASS |
| 5 | 565 | PASS |

Последующие: 564–581 мс, среднее 570,25 мс. Разницу первого и последующих не следует считать доказательством cold/warm start; данных о серверной инициализации недостаточно. Benchmark и игровые/YDB проверки не повторены; ранее установленные результаты не меняются.

## 4. Cleanup и расходы

**PASS cleanup.** До и после: 1 Function (adventurer-diag-function), 1 API Gateway (adventurer-diag-gateway), 1 YDB (adventurer-diag-ydb), 2 SA (adventurer-diag-invoker, adventurer-diag-runtime). Сравнение точных id/name по четырём JSON-спискам: dry == before == after == independent == additional final. Временная функция удалена, после удаления операция завершившейся версии недоступна с NotFound; нет новых или поздно появившихся ресурсов на момент независимой сверки. Дополнительного стенда нет. Watchdog оставлен как страховка, а не доказательство его будущего исполнения.

- **Actual observation**: перед опытом и после удаления/перезагрузки панели billing за 30 дней отображалось 0,0004 ₽ общего потребления, баланс 0,00 ₽, грант 4000/4000 ₽ до 01.03.2027. Видимой разницы нет; агрегат не даёт точного расхода по Function, возможен лаг.
- **Estimate** (официальная [тарификация](https://yandex.cloud/ru/docs/functions/pricing)): 18,97 ₽/млн вызовов, 6,48 ₽/GiB·h сверх бесплатного объёма. 5 × 10 s × 0,25 GiB × 6,48/3600 = 0,0225 ₽ + 5 × 18,97/1e6 = 0,00009485 ₽. С резервом оценка <0,05 ₽ (<1 ₽), без учёта free tier. Это расчёт, не billed amount и не hard cap. Provisioned 0; новых тарифицируемых постоянно работающих компонентов не создано.
- **Unavailable/SKIP**: точная тарифицированная длительность, изолированное фактическое потребление и отдельные cold start метрики не получены. Не выдаём стоимость аккаунта или клиентскую latency за эти данные.

## 5. Диагноз и сравнение методов

Минимальная функция успешно развёрнута через документированный async CLI с operation ID. Значит, в момент этого опыта общий доступ к Functions и путь публикации минимального ZIP исправны. Нельзя утверждать, что устранён корень прежнего Unavailable или 135s timeout: опыт отличается размером пакета, зависимостями, этапом работы с SA/YDB и временем. История удалённых ресурсов не сохранилась в доступном представлении. **ROOT_CAUSE: UNKNOWN**; отсутствие публичного инцидента не исключает частный сбой.

| Путь | Наблюдаемость/риски |
|---|---|
| CLI synchronous | Удобен, но зависание или потеря канала до ответа оставляют неясным статус серверной операции. При таймауте не повторять submit вслепую. |
| CLI `version create --async` | Предпочтителен: operation ID быстро возвращается, затем bounded polling `yc operation get`, сохранение safe fields и независимый readback ACTIVE. Проверен 04E. |
| REST API Function.createVersion | Документированный ответ Operation, inline ZIP в base64 либо Object Storage; требует аккуратного обращения с IAM и обработки ошибок. В 04E не вызывался; не нужен новый bucket. |
| Консоль | Удобна для небольшой ручной публикации (редактор/файл/ZIP), но сложнее автоматически сохранить измерение, operation ID и гарантировать воспроизводимый timeout/cleanup. Не развёртывал второй ресурс. |
| Source packaging | Минимальный ZIP без зависимостей проверен. Следующее сравнение — существующий benchmark package; заранее проверять архив, hashes, размер/состав, зависимости. Не делать вывод о виновности пакета без опыта. |

Документация: [Управление версиями](https://yandex.cloud/ru/docs/functions/operations/function/version-manage), [CLI create](https://yandex.cloud/ru/docs/cli/cli-ref/serverless/cli-ref/function/version/create), [REST createVersion](https://yandex.cloud/ru/docs/functions/functions/api-ref/Function/createVersion), [История операций](https://yandex.cloud/ru/docs/functions/operations/operation-logs), [Диагностика ошибок CLI](https://yandex.cloud/ru/docs/cli/error).

## 6. Рекомендация

Следующим отдельным, явно разрешённым заданием можно проверить **ровно один bounded async deployment существующего benchmark package** с тем же запасом расходов, отдельным cleanup, operation ID/статусами и проверкой ACTIVE; не начинать массовый benchmark, пока не подтверждены этот этап и безопасность. Сначала сравнить время/статусы deployment, затем отдельно решать вопрос native benchmark. Если снова есть pending/Unavailable или нет operation ID — не делать повторный submit, сначала read-only status, cleanup, отчёт. Независимую локальную финансовую защиту и интерфейс можно развивать без ожидания полной cloud reliability.

Черновик обращения в техподдержку (не отправлен, требуется отдельное решение):
> 01.01.2027 около 03:07:54 UTC Cloud Functions version create вернул Unavailable, request ID b9fa7913-e682-4ad3-ac27-4c449e312a7a. В 19:39–19:42 UTC для cloud04d-504e6443ef версия не ответила за 135 с, клиентский timeout exit 124, operation ID не получен, функция впоследствии удалена. При этом 20:01:27 UTC минимальная private Function получила operation d4esvi8q01f3cfjr4kd8, done=true и ACTIVE, 5/5 вызовов. Просим уточнить серверное состояние/причину предыдущих createVersion, возможные затруднения deployment/очереди и способ получить историю операций после удаления ресурса. Как правильно отличать локальный таймаут от незавершённой серверной операции, если operation ID не пришёл?

## 7. Итоговый контроль

| Проверка | Статус |
|---|---|
| Status, docs, CLI, IAM, quotas, baseline, billing preflight | PASS |
| Исторические серверные причины | SKIP / UNKNOWN |
| Local handler, syntax, budget, dry cleanup, detached watchdog | PASS |
| One async createVersion + operation polling + ACTIVE | PASS |
| Private limits + 5/5 JSON invocations | PASS |
| Exact cleanup + независимая сверка | PASS |
| Billing observation | PASS; изолированный billed cost SKIP |
| Benchmark, YDB, game, MQTT, production | SKIP по ТЗ |

Не менялись develop/main, runtime, data1–5, BUILD/CACHE, batch default OFF, Codex, расписания и MQTT. До публикации отчёта develop `a4ded830f9a9ddfc506c150838df660a1cd1e670`, main `7034b7855d88022cf36abd779d1448f4aaca5335` проверены. Изменения GitHub ограничены новым отчётом и своим журналом выполнения на отдельных ветках.
