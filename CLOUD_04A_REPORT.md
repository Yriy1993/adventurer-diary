# CLOUD-04A — компактное хранение YDB
31.12.2026 · BASE_SHA d7a16560348650ac46e7f1559eb41875ab64f0eb · **b266 без bump**. Изолированный код native YDB adapter + рабочая локальная SQLite-модель; **native execution SKIP**, никаких живых облачных запросов/ресурсов/расходов. Main b265 неизменна.

## Что выполнено
- 12 отдельных компактных таблиц `cloud04a_*` ([schema](cloud/yandex/compact_schema.yql)): account/campaign authority/lease, invite/session + scoped exact lookup, projection, receipt/event, budget/op_count/control. Только параметризованные полные PK и bounded event range 32. No oversized JSON; read-only preview/verify/state/receipt/watch/events не записывают business rows. Одна отдельная компактная admission запись budget на попытку, даже неверную; control проверяется обеими транзакциями.
- [compact_store.py](cloud/yandex/compact_store.py): общий ограниченный SQL/YQL adapter, SQLite реальная транзакция + native SDK prepared/SerializableReadWrite/commit/rollback, без автоматического replay unknown commit. Никакой auto schema deployment/network. [compact_service.py](cloud/yandex/compact_service.py): existing 03B HMAC join/retry/revoke, 03C RS256/bootstrap/game signer guard, account/role/scope/lease/epoch/auth/revoke. Raw compact bearer без доверенного guard не допускается. Синтетический test.increment атомарно пишет projection/event/receipt/op_count; при reject только receipt/op_count; immutable replay same ID, changed body 409. Unknown commit — 503, query receipt/retry same operation/claimant. Account-wide persistent private stop и scoped emergency revoke вне admission quota, без обхода client auth.
- TTL/retention: deadline ≤600 s, invite ≤120 s, cap 2 campaigns/16 invites/6 sessions/128 receipts/128 events, 400 attempts/account, 30/10 s, no eviction/reuse действующих receipts. После expiry/stop недоступно; retention/archive/tombstone для долгой игры отдельно. Не хранить открытые credentials; native row mappings/composite PK. Не подключали реальные игровые данные или миграцию.
- [COMPACT_PERSISTENCE.md](cloud/yandex/COMPACT_PERSISTENCE.md) — контракт, limitations, сравнение и план короткого native live теста. Независимая финансовая остановка Gateway до production обязательна.

## Фактические проверки
| Группа | Результат |
|---|---|
| `PYTHONPATH=<ydb 3.40.1> python cloud/yandex/test_compact.py` | **32/32 PASS**. Реальная локальная SQLite: независимые клиенты signed bootstrap→join→verify/RPC, denial raw API/JWT/scope/role, privacy/read-only budget only, concurrent join same/different claimant, join/revoke, unknown admission/join/submit, rollback/no partial, same ID and distinct ops same revision race, fencing, receipt recovery/replay/collision, caps+retention, bounded event range/reset, emergency revoke/stop при exhausted quota и restart, other account isolation, secrets not stored. Native adapter recording: installed SDK signatures, parameter declarations/types/prepare/SerializableReadWrite, separate read/write, bounded PK/range, rollback and lost commit response after join/submit recovered without second session/operation; recorder исполняет **переведённые** запросы в SQLite, не YQL compiler. |
| `python cloud/yandex/compact_compare.py` | 60/60 одинаковых ответов старой и новой модели; логические bytes/statements измерены локально. Отдельно от числа unit tests. |
| CLOUD-03C/03B | 36/36 RS256/SQLite, 35/35 invite/transaction PASS. |
| CLOUD-01/02 | Python server 19/19, JWT handler 5/5, SDK 3/3, Node contract/adapters/local loopback WS 31/31 = 58/58. |
| CLOUD-03A | model 24/24, DOM LinkeDOM 34/34, SW VM 6/6 = 64/64 (не настоящий Chromium/физическая камера). |
| Автономные | clock 23/23, b221 37/37, b220 15/15 = 75/75. |
| Legacy R39c | forced legacy/unknown-ref/item OK; старый `FAIL rules: keys 28/26` неизменен с b265/b266; не новый регресс. |
| Syntax/diff/no secrets | PASS. |
| Native YDB/real Gateway/issuer, physical QR/phone/browser/F5, live MQTT/WSS | **SKIP**. Установленного локального YDB emulator/CLI/container runner не обнаружено; новая установка среды не предпринималась. Native YQL сверена с docs и SDK signatures, но не компилировалась/не исполнялась на YDB. Никаких внешних тестов облака. |

**32 новых + 268 регрессионных = 300 PASS**, отдельно 60 сравнительных вызовов и известный R39c FAIL. Реальные секреты не использовались; SDK и LinkeDOM установлены во временную тестовую папку, без изменения зависимостей runtime. Все тесты на синтетических локальных данных. См. команды предыдущих отчётов [03C](CLOUD_03C_REPORT.md), [03A](CLOUD_03A_REPORT.md).

## Сравнение компактного хранения
Одинаковая локальная нагрузка: 10 increment, 10 receipt, 20 state, 20 events, 2 клиента.
- Старый JSON: 60 SELECT + 60 write, read 229696 B, write 235332 B (60 full-document rewrites).
- Compact: 400 SELECT + 100 write, read 39430 B, write 6020 B (60 budget, 10 projection, 10 receipt, 10 event, 10 op_count). Нет переписывания projection на 50 read calls. Логические значения payload без wire/metadata: записываемых bytes **в 39.1 раза меньше**, читаемых — в 5.8 раза меньше. Statements больше, реальная latency/CPU/RU могут оказаться выше на малых rows.
- Упрощённый payload RU proxy: 617 old vs 600 compact, условная сверх-free ставка 24.64 ₽/1M из 02C → ~0.015203 vs 0.014784 ₽. Это арифметика, **не измеренная RU или стоимость**, не учитывает overhead/CPU/transaction/metadata/prepare/Function/egress/Gateway/retries. При условном 16 KiB JSON старый proxy 2160 RU на 60 calls; это отдельный сценарий, не измерение. Реальные RU и GBh обязательны. 50 ₽ — ориентир, не hard cap.

## Что дальше
Рекомендуемый малый этап **CLOUD-04B — короткий native YDB proof**, отдельное согласование до облака/расходов: schema compile и key-plan, actual native race/receipt/revoke/stop/unknown commit/readback; сравнение RU/latency/GBh для одинакового bounded workload, затем оценить batch roundtrips. Только private Function/YDB, без public Gateway, synthetic data, узкие роли/временные ресурсы и verified cleanup; см. план в [контракте](cloud/yandex/COMPACT_PERSISTENCE.md). До production обязательны trusted provisioning/profile/key custody/issuer/refresh, integrated authority/receipts, финансовый fail-safe и независимый аварийный Gateway stop. Реальный браузер, телефон, UI/долгая игра и реальные сохранения отдельно.

Не изменены основной runtime, BUILD/CACHE b266, main, data1–5, MQTT, Pages, diagnostics, Диск, reports, локальная работа Codex, расписания и облачные ресурсы. Один проверенный fast-forward develop; следующая задача не запускалась.
