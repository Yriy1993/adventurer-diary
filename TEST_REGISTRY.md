# Реестр автоматических тестов — b275

**Адресное дополнение b276 / CLOUD-05B (02.01.2027):** историческая сводка полного b275 ниже сохранена; нового полного игрового прогона не было. В registry добавлены автономные CLOUD-04D/05A и b276 (cloud/full groups) и отдельный browser test (safe=false). 169 Python + 45 Node cloud PASS; b266 24 fixture + 34 DOM PASS; b276 22 DOM + 2 controlled offline PASS; release guard 18 PASS, изолированная projection 43 blobs PASS. Реальный browser 390/1280 и PWA F5 SKIP. Подробнее [CLOUD_05B_REPORT.md](CLOUD_05B_REPORT.md).

Единый источник для запуска: [tools/test-registry.json](tools/test-registry.json). BASE b274: `cf60d6cf8c70dbfcb5c9d3374c867b7f79e9a6a4`; результаты предыдущего Дота — [реестр b274](https://github.com/Yriy1993/adventurer-diary/blob/cf60d6cf8c70dbfcb5c9d3374c867b7f79e9a6a4/TEST_REGISTRY.md), независимая проверка — [отчёт Codex](https://github.com/Yriy1993/adventurer-diary/blob/0ffec66dcfd3efac75e0716d668b54bf526bdeb9/reports/CODEX_b274_cf60d6c.md). BASE-статусы исторических автономных тестов перенесены из проверенного b274 с идентичным runtime; для новых тестов — фактический запуск на b274. Только чистый тестовый checkout и вымышленные профили. Старые названия bNNN не означают живые mixed versions.

## Как запускать
Из корня репозитория, после проверки наличия зависимостей (рекомендуются Node.js 22+ и Python 3.10+):
- `python tools/run_tests.py --group quick` (или `npm test`) — быстрая адресная группа; это подмножество full.
- `python tools/run_tests.py --group full` (или `npm run test:full`) — все разрешённые автономные команды, включая локальные cloud fixtures; внешняя сеть/Chromium не запускаются.
- `python tools/run_tests.py --group cloud` — только локальные облачные fixtures и сравнение, никакого YDB/Worker/аккаунта.
- `python tools/run_tests.py --group evidence` — исторические диагностические свидетельства и локальное сравнение моделей, не отдельная текущая регрессия.
- `python tools/run_tests.py --group full --list` — список точных команд; `--logs-dir <каталог>` и `--json-out <файл>` — опциональные локальные логи.
- Launcher допускает только явно отмеченные safe-команды из реестра, запускает без shell, с таймаутом и минимальной средой без токенов. Отсутствие prerequisites — SKIP с причиной, FAIL возвращает ненулевой exit. Не устанавливает зависимости и не запускает browser/live автоматически. Проверки с синтетическим HTTP/WS обслуживают только 127.0.0.1. Символы окружения в ручных командах ниже задаются в терминале (Windows: `$env:BROWSER_BUILD='275'` и т. п.).

**Сводка b275:** один full: 71 PASS / 1 FAIL / 5 SKIP. FAIL — жёстко записанный номер 274 в историческом b269, не ошибка игровой механики; оставлено исходное утверждение согласованности BUILD/CACHE/smoke, номер читается из текущего index.html, адресный повтор 69 PASS. Новые проверки: 16 field UI-dispatch, 25 restart fragments (в full 24, затем добавлен pre-F5 сценарий). Итог по последней проверке каждой из 77 команд: 72 PASS / 0 FAIL / 5 SKIP, не второй full. 1856 game + 160 локальных cloud + 14 guard = 2030 исполненных проверок, НЕ уникальное покрытие; отдельно 11 исторических evidence и 60-вызовный сравнительный benchmark. Chromium не установлен, новый browser сценарий exit 77; живой MQTT/YDB исключены.

## Автономные команды
В скобках количество успешно выполненных checks конкретного запуска; **quick** — быстрая группа.

| Команда | Prerequisites | b274 | b275 | Уточнение |
|---|---|---|---|---|
| `node --test cloud/test.mjs` | node, python | PASS (25) | PASS (25) | exit 0; Синтетические провайдеры/SQLite/loopback HTTP или WS; никаких облачных аккаунтов. |
| `node --test cloud/yandex/test_adapter.mjs` | node, python | PASS (3) | PASS (3) | exit 0; Синтетические провайдеры/SQLite/loopback HTTP или WS; никаких облачных аккаунтов. |
| `cd cloud/yandex && python -m unittest test_bootstrap.py` | python, py-module:cryptography | PASS (36) | PASS (36) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `cd cloud/yandex && python -m unittest test_compact.Local` | python, py-module:cryptography | PASS (26) | PASS (26) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `cd cloud/yandex && python -m unittest test_compact.NativeRecording` | python, py-module:cryptography, py-module:ydb | SKIP | SKIP | missing py-module:ydb; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `node --test cloud/yandex/test_https_adapter.mjs` | node | PASS (2) | PASS (2) | exit 0; Синтетические провайдеры/SQLite/loopback HTTP или WS; никаких облачных аккаунтов. |
| `cd cloud/yandex && python -m unittest test_invite_sessions.py` | python, py-module:cryptography | PASS (35) | PASS (35) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `cd cloud/yandex && python -m unittest test_jwt_handler.py` | python | PASS (5) | PASS (5) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `node --test cloud/yandex/test_native_ws.mjs` | node, python, py-module:websockets, node-websocket | PASS (1) | PASS (1) | exit 0; Синтетические провайдеры/SQLite/loopback HTTP или WS; никаких облачных аккаунтов. |
| `cd cloud/yandex && python -m unittest test_sdk.py` | python, py-module:ydb | SKIP | SKIP | missing py-module:ydb; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `cd cloud/yandex && python -m unittest test_server.py` | python | PASS (19) | PASS (19) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `cd diagnostics/cloudflare && node test.mjs` | node, node-module:miniflare | SKIP | SKIP | missing node-module:miniflare; Локальный Miniflare; не внешний Worker. |
| `cd diagnostics/yandex-cloud && python -m unittest test_local.py` | python | PASS (8) | PASS (8) | exit 0; Изолированное локальное тестирование. SDK, где нужен, проверяется recorder/fake, не живой YDB. |
| `node tools/dom-b266-cloud.js` | node, node-module:linkedom | SKIP | SKIP | missing node-module:linkedom; Изолированный DOM, fetch/WebSocket запрещены fixture; требует linkedom. |
| `cd cloud/yandex && python compact_compare.py` | python, py-module:cryptography | PASS | PASS | exit 0; Локальное сравнение моделей, метрики логических операций/байтов, не проверка живых квот; не включать в число независимых assertions. |
| `cd cloud/yandex && python compact_live_probe.py` | python, py-module:ydb, py-module:cryptography | SKIP | SKIP | missing py-module:ydb; __main__ = rehearse(), recorder SQLite и 21/60 сценариев; не добавлять к независимым проверкам. Отдельный handler ниже НЕ вызывается. |
| `node tools/test-b270-network-audit.js` | node | PASS (11) | PASS (11) | exit 0; Исторический аудит предшествующего b270 пути (synthetic b269); не критерий текущей сетевой механики и не добавлять к независимым регрессиям. |
| `node tools/campaign-selftest.js` | node | PASS (50) | PASS (50) | quick; exit 0; Синтетические кампании, fake MQTT, переключение транспорта и сессии. |
| `node tools/r39c.js` | node | PASS (7) | PASS (7) | quick; exit 0; Codec acceptance и информативный размер QR; вывод FAIL теперь влияет на exit code. |
| `node tools/test-b168.js` | node | PASS (140) | PASS (140) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b180-network.js` | node | PASS (31) | PASS (31) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b181-notice.js` | node | PASS (13) | PASS (13) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b183-powers.js` | node | PASS (13) | PASS (13) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b186-ui.js` | node | PASS (43) | PASS (43) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b188-storage.js` | node | PASS (28) | PASS (28) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b189.js` | node | PASS (21) | PASS (21) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b190-party.js` | node | PASS (49) | PASS (49) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b190-wire.js` | node | PASS (10) | PASS (10) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b191.js` | node | PASS (46) | PASS (46) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b192.js` | node | PASS (26) | PASS (26) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b193.js` | node | PASS (32) | PASS (32) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b194.js` | node | PASS (22) | PASS (22) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b195.js` | node | PASS (38) | PASS (38) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b196.js` | node | PASS (21) | PASS (21) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b197.js` | node | PASS (15) | PASS (15) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b198.js` | node | PASS (6) | PASS (6) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b199-wire.js` | node | PASS (18) | PASS (18) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b199.js` | node | PASS (39) | PASS (39) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b200.js` | node | PASS (13) | PASS (13) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b201.js` | node | PASS (11) | PASS (11) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b202.js` | node | PASS (25) | PASS (25) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b203-fix1.js` | node | PASS (42) | PASS (42) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. Частично перекрывающиеся расчёты; fix1 добавляет ревизию/фенс. Оба сценария сохранены. |
| `node tools/test-b203.js` | node | PASS (56) | PASS (56) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. Частично перекрывающиеся расчёты; fix1 добавляет ревизию/фенс. Оба сценария сохранены. |
| `node tools/test-b205.js` | node | PASS (32) | PASS (32) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b206.js` | node | PASS (16) | PASS (16) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b207.js` | node | PASS (15) | PASS (15) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b208.js` | node | PASS (26) | PASS (26) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b209.js` | node | PASS (34) | PASS (34) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b210.js` | node | PASS (35) | PASS (35) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b211.js` | node | PASS (8) | PASS (8) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b212.js` | node | PASS (16) | PASS (16) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b213.js` | node | PASS (63) | PASS (63) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b214.js` | node | PASS (55) | PASS (55) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b215-clock.js` | node | PASS (19) | PASS (19) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b215-property.js` | node | PASS (14) | PASS (14) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b215-ui456.js` | node | PASS (20) | PASS (20) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b215-uifix1.js` | node | PASS (19) | PASS (19) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b215.js` | node | PASS (15) | PASS (15) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b218.js` | node | PASS (44) | PASS (44) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b220.js` | node | PASS (15) | PASS (15) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b221.js` | node | PASS (37) | PASS (37) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b257-heal-unit.js` | node | PASS (14) | PASS (14) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b263-clock.js` | node | PASS (23) | PASS (23) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b266-cloud.js` | node | PASS (24) | PASS (24) | exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b266-pwa.js` | node | PASS (6) | PASS (6) | quick; exit 0; CacheStorage в VM, точный BUILD/CACHE/smoke; не живой service worker. |
| `node tools/test-b269-growth-shrink.js` | node | PASS (69) | PASS (69) | Первый полный прогон: FAIL только hardcoded 274. Проверка согласованности теперь читает BUILD; адресный повтор 69 PASS.; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b270-maintenance-local.js` | node | PASS (87) | PASS (87) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b270-maintenance-network.js` | node | PASS (103) | PASS (103) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b271-powers-local.js` | node | PASS (43) | PASS (43) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b271-powers-network.js` | node | PASS (52) | PASS (52) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b272-remaining-local.js` | node | PASS (24) | PASS (24) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b272-remaining-network.js` | node | PASS (43) | PASS (43) | quick; exit 0; Автономные производственные обработчики/fixtures. Версия в старых synthetic flags не означает живой mixed-version. |
| `node tools/test-b273-battle-fragments.js` | node | PASS (20) | PASS (20) | quick; exit 0; 20 строгих проверок полной VM: перестановка, конфликт, срок, dirty, приватность, реальные квитанции/F5. Synthetic часть помечена snapshot275 для современного хоста, сохранена проверка конфликта байтов при одном токене. |
| `node tools/test-b274-rules-qr.js` | node | PASS (9) | PASS (9) | quick; exit 0; Реальный QR-codec и импорт правил, fresh indexed item/char и legacy; не физическая камера. |
| `node tools/test-b275-field-ui.js` | node | FAIL (0) | PASS (16) | quick; exit 0; Фактический HTML Изученные силы, production click dispatcher, физический результат/отмена, ПС, поддержание, F5 и полный NPC; DOM fixture, не Chromium. |
| `node tools/test-b275-battle-restart.js` | node | FAIL (17) | PASS (25) | quick; Первый full 24 PASS; адресный повтор с дополнительным pre-F5 сценарием 25 PASS.; Новый VM ведущего с реальным сохранённым состоянием, одинаковый request ID, несовпадающие поколения, непересекающиеся части в двух порядках, приватность/receipt/F5/reconnect, лимит конверта. |
| `cd tools && python -m unittest test_release_guard.py` | python, git | PASS (14) | PASS (14) | quick; exit 0; Временные локальные git-деревья; не выпуск main. |

## Браузерные сценарии — SKIP (98, включая 4 исторических probe)
Playwright доступен; комплектный headless shell отсутствует, /usr/bin/chromium — wrapper без исполняемого /usr/lib/chromium/chromium. CHROMIUM_EXECUTABLE и SW_CHROMIUM_PATH не заданы. Установка не предпринималась. В старых сценариях проверить фиксированные ожидания и соответствующую версию до вывода о регрессии. Все перечисленные ниже — ручные команды Codex после наличия рабочего Chromium; отдельные тестовые профили, не реальные сохранения. Для probes/скриншотов временный checkout и выходной каталог. Таблица не является разрешением на запуск live.
| Команда | Уже установленный браузер / особенность | b275 |
|---|---|---|
| `node cloud/browser-test.mjs` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b191.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b192.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b193.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b194.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b195.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b196.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b197.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b198.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b199.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b201.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b202.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b203-fix1.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b203-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b203.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b205.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b206.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b207-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b207.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b208.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b209.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b210-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b210.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b211-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b211.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b212-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b212.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b213.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b214-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b214.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b215-uifix2.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b216.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b217.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b218.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b219.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b220.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b221.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b222.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b223.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b224.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b225.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b226-reactions.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b227-camp.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b227-closures.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b228-powers.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b232-summons.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b234-castguard.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b234-reaction-ui.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b234-rest-draft.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b235-initiative.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b235-npc-ally.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b235-special-cast.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b236-power-plan.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b236-power-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b237-defense-wire.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b237-power-defenses.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b237-scatter-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b238-local-cargo.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b238-remote-cargo.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b239-power-costs.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b239-power-wire.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b240-wreck-lifecycle.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b240-wrecks.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b242-actors.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b242-farsight.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b242-lower-wire.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b242-slow-wire.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b243-batch.js` | CHROMIUM_EXECUTABLE | SKIP |
| `node tools/browser-b243-combat-ui.js` | Комплектный Chromium; SW_TEST_ROOT — при отдельном checkout | SKIP |
| `node tools/browser-b245-integration.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b247-deck-ui.js` | Комплектный Chromium | SKIP |
| `BROWSER_BUILD=275 node tools/browser-b248-battle-recovery.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b248-epoch-fence.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b249-hand-powers.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b250-compact-ui.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b251-heal.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b253-power-peace.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b255-personal-transport.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b256-quick-attack.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b257-heal.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b259-quick-attack.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b261-compact.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b262-ammo.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b263-clock.js` | Комплектный Chromium | SKIP |
| `node tools/browser-b269-growth-shrink.js` | SW_CHROMIUM_PATH | SKIP |
| `node tools/browser-b270-maintenance-local.js` | SW_CHROMIUM_PATH | SKIP |
| `node tools/browser-b271-powers.js` | SW_CHROMIUM_PATH | SKIP |
| `node tools/browser-b272-remaining.js` | SW_CHROMIUM_PATH | SKIP |
| `SELFTEST_BUILD=275 SELFTEST_SCREENSHOT=<временный путь PNG> node tools/selftest.js` | CHROMIUM_EXECUTABLE; screenshot во временный файл | SKIP |
| `BROWSER_BUILD=239 node tools/upgrade-b239.js` | Комплектный Chromium; локальные исходные git SHA, git/tar | SKIP |
| `BROWSER_BUILD=241 node tools/upgrade-b241-brand.js` | Комплектный Chromium; локальные исходные git SHA, git/tar | SKIP |
| `BROWSER_BUILD=242 node tools/upgrade-b242.js` | Комплектный Chromium; локальные исходные git SHA, git/tar | SKIP |
| `BROWSER_BUILD=275 UPGRADE_BUILDS=273 node tools/upgrade-b243-assets.js` | SW_CHROMIUM_PATH; локальные исходные git SHA, git/tar | SKIP |
| `node tools/audit-b200-probe.js` | CHROMIUM_EXECUTABLE; probe пишет отчёт, отдельная копия | SKIP |
| `node tools/probe17n.js` | Комплектный Chromium; probe пишет отчёт, отдельная копия | SKIP |
| `node tools/probe_hdr.js` | Комплектный Chromium; probe пишет отчёт, отдельная копия | SKIP |
| `node tools/probe_r18.js` | Комплектный Chromium; probe пишет отчёт, отдельная копия | SKIP |
| `node tools/browser-b275-field.js` | Playwright и рабочий Chromium, SW_CHROMIUM_PATH | SKIP (exit 77) |


## Внешние сценарии — SKIP (13)
Эти команды **не включены в launcher и не запускались**: реальные MQTT/HTTP/YDB, ресурсы, потенциальные расходы. Только по отдельному заданию с разрешённым изолированным стендом; точные переменные/аргументы уже заданы в соответствующем исходнике и исходной документации. Секреты не печатать и не помещать в репозиторий.
| Команда (только отдельно авторизованная) | Prerequisites | b275 |
|---|---|---|
| `cloud/yandex/compact_live_probe.py` — handler Function, не CLI | отдельное явное разрешение, изолированная IAM-only Function и native YDB | SKIP |
| `bash cloud/yandex/compact_live_run.sh <approved-folder-id> confirmed-cloud04c-test` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды | SKIP |
| `python cloud/yandex/jwt_live_probe.py run <approved-gateway-url>` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды | SKIP |
| `bash cloud/yandex/jwt_live_run.sh <approved-folder-id> confirmed-cloud02d-test` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды | SKIP |
| `cloud/yandex/private_live_probe.py` — handler Function, не CLI | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды | SKIP |
| `node diagnostics/cloudflare/live-do.mjs` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, DIAG_KEY (не в git/отчёте) | SKIP |
| `node diagnostics/cloudflare/live.mjs` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, DIAG_KEY (не в git/отчёте) | SKIP |
| `node diagnostics/yandex-cloud/live-ydb.mjs` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, DIAG_KEY, TARGET_URL | SKIP |
| `node diagnostics/yandex-cloud/live.mjs` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, DIAG_KEY, TARGET_URL | SKIP |
| `node tools/mqtt-b203.js` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, Playwright и Chromium | SKIP |
| `node tools/mqtt-b221.js` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, Playwright и Chromium | SKIP |
| `node tools/mqtt-b226-reactions.js` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, Playwright и Chromium | SKIP |
| `node tools/mqtt-b227-camp.js` | отдельное явное разрешение, изолированные тестовые профили/ресурсы и соответствующие переменные среды, Playwright и Chromium | SKIP |

## Вспомогательные файлы, alias и guard точного дерева — не отдельные регрессии
| Файл/команда | Назначение |
|---|---|
| `npm test` | Alias quick. npm run test:full = full. Не отдельные проверки и не складывать с прямым запуском runner. |
| `npm run test:full` | Alias full, не независимый набор. |
| `python tools/run_tests.py --group full` | Сам launcher, не отдельный набор проверок. |
| `cloud/yandex/local_bridge.py` | Loopback HTTP bridge запускается test_adapter.mjs. |
| `cloud/yandex/local_ws_bridge.py` | Loopback WS bridge запускается test_native_ws.mjs. |
| `cloud/yandex/seed_test.py` | Fixture generator: потенциально пишет в YDB при явном флаге. Не самостоятельный тест; не запускать. |
| `tools/historical-test-harness.js` | Harness, импортируется тестами. Не отдельная проверка. |
| `tools/ui-choice-b211.js` | Вспомогательные browser UI actions. |
| `python tools/release_guard.py <candidate-tree-sha> --repo . --expected-build 275` | Проверять отдельно перед релизом. Не запускать с подставным SHA. |

Синтетическая релизная проекция b275: `b2a2117b431fc6942a1f3efe294ad20e3086d49c`, 35 разрешённых путей, guard PASS. Не реальный релиз и не разрешение main.

## Конкретная приёмка Codex (после разрешения, рабочий Chromium)

Первым: `node tools/browser-b275-field.js` (390/1280, обычный вход/отмена/Ф5), `node tools/test-b275-field-ui.js`, `node tools/test-b275-battle-restart.js` (контролируемый рестарт/части/квитанции), `node tools/test-b273-battle-fragments.js`. Затем оставшиеся живые сценарии из отчёта Codex b274 по отдельному разрешению. Не запускать повторную полную регрессию без необходимости.
1. PWA: чистый checkout b275 с доступными SHA b265/b274. `BROWSER_BUILD=275 UPGRADE_BUILDS=265,274 node tools/upgrade-b243-assets.js`; обычный upgrade на одном origin/профиле, старый cache исчезает, точные SHA-256 shell-файлов, пользовательский синтетический сейв и offline F5 сохраняются. Дополнительно `SELFTEST_BUILD=275 SELFTEST_SCREENSHOT=<temp.png> node tools/selftest.js`. Если работает старый Chromium — проверить фактический исполняемый путь прежде, чем задавать CHROMIUM_EXECUTABLE/SW_CHROMIUM_PATH.
2. Силы b269–272: `node tools/browser-b269-growth-shrink.js`, `node tools/browser-b270-maintenance-local.js`, `node tools/browser-b271-powers.js`, `node tools/browser-b272-remaining.js` на текущем кандидате/точных чистых worktrees по нужному сценарию. На 390/1280 px проверить физические броски, зрение и области, поле/контакт/захват, форму и раздельные раны, привязанный UID, перезарядку, Дар воина, поддержание, F5 и отсутствие горизонтального переполнения. Эти scripts блокируют внешние запросы и service worker; не считать их PWA/MQTT PASS.
3. b274 QR/уведомления: два чистых локальных профиля. У получателя задать ненулевой электрический штраф и фиксированный аспект; у отправителя очистить оба и отключить humanEdge. Сформировать код, импортировать в профиль, который **ещё ни разу не генерировал** QR. Проверить итоговые правила и обычный item/char QR, старый plain-код; длинный персонаж — предусмотренный строкой/файлом fallback, не сжимать с потерей данных. В тестовой кампании проверить исцеление: положительное уведомление, а не «Полученный урон», повтор и F5 без второго лечения.
4. Живой MQTT b275 — только после отдельного явного разрешения, изолированные профили/кампания на текущем кандидате. Проверить крупный снимок, видимость скрытых характеристик только разрешённым, порядок фрагментов, потерю, идентичный/конфликтующий повтор и dirty, timeout и новый ID, reconnect обеих сторон, применение адресного урона/квитанции ровно один раз после F5. Управляемые повторы — в тестовом стенде, не на реальных игроках. Дополнительно повторить сценарии союзников, инициативы, передачи сил, имущества и уведомлений. Не заявлять, что контролируемые VM проверки заменили физическую сеть. Полный перезапуск ведущего: b275 помечает каждый ответ случайным snapshot275, части разных поколений одного ID не смешиваются. Старый запрос отменяется, новый целостный ответ принимается. Реальный restart/reconnect ещё проверить отдельно.
5. Если доступен SDK в изолированном окружении, `cd cloud/yandex && python -m unittest test_compact.NativeRecording test_sdk.py` (чистые recorder/fake, полезно сверить установленную версию, не реальные credentials). Для Miniflare и linkedom — команды в реестре только при заранее доступных зависимостях. Настоящие облачные испытания отдельно после стабильной публикации.
