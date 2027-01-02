# DOT CLOUD-07A/B/C — промежуточный итог: BLOCKED

BASE_SHA: 91f431f05b683701cd2d423aca5fce20fe8b117b
07A_CHECKPOINT_SHA: b190999abc57baf93e90c7b7cb70fcf9d0347403
07A_TREE: a0f42b03ee1b4a618f9f13c12f3768a26b831d94
BUILD: 279 (no runtime changes)
STATUS: BLOCKED at 07B; 07A local projection/attachment PASS; 07C not started.
Main: 7034b7855d88022cf36abd779d1448f4aaca5335 unchanged.

# CLOUD-07A — локальная карта и адаптер игровых проекций (02.01.2027)

BASE develop `91f431f05b683701cd2d423aca5fce20fe8b117b`, tree `9e5bfed4677507082dcdcb6e3c2931161eb69008`, b279. Main b275 `7034b7855d88022cf36abd779d1448f4aaca5335`. Только synthetic dev fixture; production закрыт. 07A: PASS в объёме изолированного адаптера чтения/локальной привязки и карты; **07B BLOCKED** до решения о границе авторитета и контракта транзакций. 07C не начат. Не опубликована b280: runtime не менялся.

## Карта настоящих путей b279

| Домен | Канонический источник / существующие пути | Фактически подключено 07A / ещё нет |
|---|---|---|
| Герои, личные данные | `app1.js D.S.chars, D.norm/load/save, D.campaignHeroEligible/bindCampaignHero`; `net.js onlGuestHeroText, gearSnapshot, onlRememberHero/receiveHeroPart` | Явная локальная привязка синтетического существующего героя (не копия); исходные ID, ключ кампании, правила, деньги, UID/кол-во вещи, заметки и F5 PASS. Presence/profile/gear transport и изменение героя на стороне мастера **не подключены**. |
| NPC, бой, скрытые параметры | `app6.js D.S.gm.combat, r.npcs, D.netBattleSnapshot/battleOrder/revealKeys, D.netCombatSnapshot, D.netRoundApply/NetRoundCardApply`; `net.js battleView/battleCommand/battleSubmitAttack` | Адресный read-only снимок существующим `D.netBattleSnapshot`; скрытый NPC не передан, скрытое имя — alias, Защита раскрыта только A. Действия, ход/раунд, полноценные NPC и применение снимка **не подключены**. |
| Силы и ОС | `app6.js D.netBattlePowerBatch, D.netBattleIncomingApply/D.netBattleDamageResult`, `app7.js D.netApplyTimedPower`, `party.js maintenance270`, локальные netAttackOutbox/netReceipts | Поля адресного снимка через существующие функции; режимы автоматизации сохранены. Расход/применение/продление/поддержание и квитанции **не подключены**. Отдельная контролируемая b270/b272 регрессия не равна cloud. |
| Имущество, казна | `party.js r.party, hostCommand, write, partyHostMessage, partyGuestMessage, queue, view` | Existing scoped view (`D.partyTest.view`, `validView`); общая казна и индивидуальное скрытое хранилище PASS. Никаких новых расчётов. Передача/резерв/подтверждение/возврат **не подключены**. |
| Транспорт, лагеря | Те же `party.js locations, knownCamp220, storeAccess, vehicleSites, garage, wreckView240` | Scoped view, неизвестное место не попадало игроку B; движение/перенос/владение/груз/тайники **не подключены**. |
| Правила, календарь | `D.campaignData, r.rulesData/rulesRev, D.rulesFor`, `party.js clockPublic/clockInit/clockAdvance` | Точный fingerprint, правила снимка, уже существующий календарь и ID. Глобальные локальные правила не заменяются. Изменения правил/промотка **не подключены**. |
| Общие заметки, хроника | `campaign-public.js D.publicNormalize/publicWireData/publicApply`, `net.js publicGet/publicPart/publicEdit/publicAck` | Существующий wire-контракт, старый текст сохраняется как legacy-notes, без `D.S.notes/c.notes`. Общие изменения/авторство/source revision и ack **не подключены**. |
| Сессии, отказ и финансы | `cloud/contract.mjs, outbox.mjs, session.mjs`, `cloud/yandex/compact_service.py, compact_store.py, financial_admission.py` | Только trusted synthetic mapping scope → did/hero; GM локальный авторитет. Реальный JWT game session не связан с игровым did/hero, transport not connected; отсутствие серверного авторитетного результата доказано ниже. |

## Изолированный адаптер

`cloud/game-projection-fixture.mjs` не импортируется PWA, не входит в precache, не слушает порт. В явном fixtureOnly режиме с однокампанийным синтетическим профилем, двумя уникальными trusted actor bindings и существующим составом room возвращает per-recipient snapshot (rules/public/party/battle) через живые функции. Запрещены произвольный provider, account, campaign, actor, повторяющаяся/отозванная принадлежность; нет входа записи/GM snapshot для игрока. Синтетические значения epoch/revision/cursor — аргументы стенда, не серверная квитанция. Это не аутентификация сама по себе, trusted mapping не может создаваться из тела запроса. `bindFixtureHero` использует существующую eligibility/bind/save, возвращает прежний in-memory state при отказе сохранения. Нет переписывания локального героя или импортирования полного состояния ведущего. Реальные auth, guest cache application, outbox и синхронизация пока не подключены.

## Почему 07B остановлен

1. CompactService._game допускает **только** `test.increment`, атомарно обновляет `counter,revision,cursor` + receipt/event. В компактной схеме нет адресных игровых снимков, входящих игровых команд, их состояния/фазы и привязки actor → did/hero. YandexProvider.verifyState также требует counter. Через реальный 05F local gateway/SQLite `game.snapshot` и `game.intent` получили 400 invalid; restart сохранил revision=0/counter=0. Это не успешная запись.
2. У игры уже есть правила и локальные транзакции. `party.js write` и `D.save` отдельно сохраняют существующий localStorage; `net.js onlHostMsg/onlGuestMsg, onlSendOne, partyWireSend/Receive` привязаны к текущей активной MQTT-сессии, устройству/peer, исходным ID/эпохам. `party`/силы имеют резерв, ожидание подтверждения цели и итоговую игровую квитанцию. Облачная квитанция принятия сообщения не может означать применение игровой операции. Простая публикация whole-room или вызов JS обработчика внутри Python транзакции без общего журнала создаёт окно между двумя независимыми commit. При потере ответа возможны повтор/потеря, отказ при устаревании, раскрытие скрытых данных.
3. Бюджет реального контракта также ограничен: в 05F synthetic guard после двух выдач приглашений (6 RPC), одного read ещё проходит, следующая попытка read получает 429 quota при действующем `LagPolicy` (0.50 ₽ внешний верх + 0.20 ₽ за попытку, uncovered cap 2 ₽). Тест не меняет policy. `MAX_BODY=8192`, party допускает view до 8 MiB с фрагментацией; нельзя отправлять full snapshot целиком и притворяться, что лимит не существует. Нужны bounded paging/delta, generation/manifest, синтетическое подтверждённое включение затрат в baseline (не fake fresh), bounded polling. Реальный тариф не измерялся.
4. Простая привязка MQTT private handlers к cloud transport подменяет transport identity, не отвечает на п. 2. Требуется отдельное согласование существенного контракта границы, как предписывает ТЗ.

**Рекомендация A (минимальная к существующей архитектуре):** мастер и текущие игровые обработчики остаются единственным авторитетом. Новый компактный storage contract для авторизованных scoped projections и pending intents, actor/session-to-canonical did/hero mapping, неизменяемые ID/epoch/expected revision/fingerprint. Раздельные (1) транспортное принятие/pending, (2) терминальный game result от GM, (3) scoped readback. Согласовать один durable GM dispatch journal, атомарный с существующей записью игры (не отдельный localStorage key с неатомарным commit), сохраняющий durable result/outbound responses; сервер atomically commit exact game receipt + scoped projection revision/cursor/epoch; receipt-first after restart, fenced lease, без автоматического изменения при отсутствии GM; bounded packetized projections/deltas, exact admission и recovery. Начать с одной механики и crash-before/after обеих границ; не разрешать 2-му пути исполнять её одновременно. Производственные ресурсы не требуются. Никаких разрешений игроку добавлять чужие снимки или выставлять applied.
**Вариант B (не рекомендован):** перенести игровые обработчики/хранилище в единую серверную транзакционную runtime-среду. Существенная смена архитектуры и риск расхождения с автономной игрой, намного больший объём. Не начинать без решения.
Отдельно согласовать, какой тип pending state доступен при отсутствии мастера (предлагаю только собственная очередь/last confirmed view, общие изменения не применяются). Это техническая граница, игровой баланс не меняется.

## Проверки

- `node tools/test-cloud-07a.cjs`: 19 PASS, два независимых VM-профиля и хост с живыми JS модулями, reuse existing saved localStorage. F5 = новый VM + D.load, не браузер.
- `python -m unittest -q test_game_integration_boundary test_financial_admission test_compact` из cloud/yandex с локальными установленными зависимостями: 73 PASS, 2 новых boundary tests (уровень local pure gateway + SQLite, без сетевого listener). 400/429 ожидаемые отрицательные исходы, не успешные игровые операции.
- Существующие controlled regressions: b270 network 103 PASS; b272 network 43 PASS; b190 party 49 PASS; cloud/test.mjs 25 PASS; release guard 25 PASS; node syntax новых JS PASS.
- Всего 337 адресных проверок (не уникальное покрытие); 21 новая. Нет FAIL в финальном прогоне. 07B/C acceptance SKIP/BLOCKED, не считать PASS.
- Реальный Chromium 320/390/1280 SKIP: системный executable отсутствует, установка в предыдущих этапах 403; повторную установку не выполняли. Live MQTT/YDB, network game sync/failure injection, UI demo integration, native/auth/billing real, full historical regression SKIP.
- Runtime, BUILD/CACHE/selftest, data1–5, main и реальные ресурсы/сейвы/расходы не менялись. Код стенда исключён из release runtime; 08 не начинать.

Для повторения: локальные команды выше. В пользовательском интерфейсе пока ничего нового; b279 не выдаётся за b280. Для 07B требуется согласование варианта A/конкретного durable cross-boundary contract; затем отдельный утверждённый continuation ID. 07C и 08 только после проверенного локального end-to-end.


Изменённые файлы в checkpoint: `STATE.md`, `CLOUD_07A_REPORT.md`, `ROADMAP.md`, `HISTORY.md`, `cloud/game-projection-fixture.mjs`, `cloud/yandex/test_game_integration_boundary.py`, `tools/test-cloud-07a.cjs`. Проверка полного tree: 369 файлов, все остальные blobs совпадают с base. Отдельная публикация отчёта только reports; очередь закрывается BLOCKED. Никаких реальных ресурсов/платежей/авторизаций или вызовов провайдера.
