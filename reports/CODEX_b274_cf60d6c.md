# b274 — независимая предрелизная проверка

TASK_ID: codex-b274-release-acceptance-v1
TASK_SHA: 6b229850842b7fcce56f6d36ce691595d36204fc
RUN_ID: codex-b274-release-acceptance-v1-20270101T173048Z
UTC_STARTED: 2027-01-01T17:30:48Z
BASE_SHA: cf60d6cf8c70dbfcb5c9d3374c867b7f79e9a6a4
BASE_TREE: a5206d19313cbd8414ceb94bec6d9ba24e1aa0bd
MAIN_SHA: 24fca7a84cea2118216f9cae80221fccea43235b
BUILD: 274
CACHE: swdeluxe274
UTC_FINISHED: 2027-01-01T17:50:05Z
STATUS: BLOCKED
VERDICT: Не готова к ручной приёмке.

Windows, изолированный detached checkout, Playwright Chromium, Node.js 26 и Python 3.12. Сохранения и кампании синтетические. Расход пятичасового лимита по счётчику владельца 74% при старте, 51% при последней сверке. Точное итоговое значение недоступно.

## Дефекты и ограничения

1. **Высокая, предрелизный блокер.** Откройте автономного героя с изученным «Разрушительным полем» → «Бой» → «Изученные силы» → «Применить». При 390 и 1280 px открывается справка «Разрушительное поле» без поля броска. Ничего не расходуется и эффект не создаётся. Старый список пустых сил всё ещё включает `damageField`, и обработчик быстрого применения отправляет его в справку. Диагностическое открытие формы напрямую подтверждает, что локальная механика эффекта существует, но результат обычного клика остаётся FAIL. Исправление отдельным заданием.
2. **Средняя, известное ограничение b273.** В контролируемом стенде после полного перезапуска процесса ведущий снова сформировал изменившийся снимок для ранее обслуженного идентификатора. Повтор в том же процессе, в том числе после переподключения, подавляется. При обычном F5 гостей квитанции сохраняются, конфликтующий дубль части отвергается. Риск непересекающихся старых и новых частей при полном перезапуске остаётся. Утечка скрытых параметров в проверенных маршрутах не наблюдалась.

## Автономные и браузерные проверки

- PASS. `node --check` для 49 изменённых JS, `git diff --check`. `data1–5.js` побайтно совпали с точной main b265. BUILD и CACHE совпали.
- `python tools/run_tests.py --group full --logs-dir … --json-out …` выполнен один раз. Штатный итог 74 PASS / 1 FAIL / 0 SKIP. 57 игровых, 13 локальных облачных, три диагностических и guard прошли. Исторические исправленные сценарии, включая b181, b186, b189, b215, campaign-selftest и R39c, PASS. Во внутренних логах успешных запусков проверены признаки фактических FAIL. Единственный исходный FAIL был разрешением Miniflare в Windows-окружении. Адресный повтор `node --test test.mjs` из `diagnostics/cloudflare` с закреплённым Miniflare и запуском локального workerd вне ограничения среды дал PASS; workerd сообщил предупреждение об отменённом запросе. Сравнение/WSS выполнялись с локальными синтетическими стендами. Очистка SQLite на Windows использовала `gc.collect()` перед исходной очисткой, без изменения утверждений.
- PASS. `BLIND267=1` и `ENTANGLE267=1 node tools/browser-b237-power-defenses.js`, `PROTECTION266=1 node tools/browser-b259-quick-attack.js`. Две ступени Ослепления/Пут, сроки, расход действия, F5 и скрытые данные. Контролируемый стенд защиты и мобильный интерфейс.
- PASS. Браузерные b269, b270 и b271, 390/1280 px. Размер и оплата, настройки и памятка поддержания, оружие по конкретному экземпляру, зрение и Дар. Там, где штатные браузерные фикстуры упирались в подложку или неоднозначный селектор, временные копии закрывали панель обычным способом, выбирали точную кнопку либо показывали статблок в штатном порядке хода. Утверждения сохранены.
- b272. Свет/Тьма и форма с естественной атакой проверены в браузере. Вход в «Разрушительное поле» через «Применить» FAIL. Проверка эффекта через диагностический прямой вход проведена отдельно.
- PASS. b273 `node tools/test-b273-battle-fragments.js` 20/20. Дополнительная контролируемая проверка полного перезапуска 21/21 с указанным выше ограничением. b274 `node tools/test-b274-rules-qr.js` 9/9, включая свежий indexed import и сброс false/пустых строк. В браузере проекции свежие профили импортировали код правил штатной кнопкой при 390/1280 px. Indexed проверен штатным кодеком отдельно от браузерного импорта.
- PASS. `UPGRADE_BUILDS=265 BROWSER_BUILD=274 node tools/upgrade-b243-assets.js`. Равенство 26 ресурсов кеша и восстановление UID, количества, принадлежности, лагеря, транспорта, денег и ПС после offline. Первое штатное переоткрытие при смене worker повторено. Дополнительная опция облачного демо в старой b265 неприменима, демо проверено отдельно на b274.

## Живой MQTT b274

Реальные Chromium, ведущий и два гостя. Проверяли обычные игровые действия, адресность, приватные данные и сохранение после F5.

- PASS. `BROWSER_BUILD=274 node tools/mqtt-b226-reactions.js --entangle267`, `--protection266`, `--mobility266`. Размер покрытия старых сил ограничен адресным smoke. Путы, помощь и квитанции, Щит/Невидимость с обнаружением, свободный бег и одна проверка скорострельности.
- PASS. В адресной версии сценария `--blind267` принудительное завершение боя отменило два незакрытых ответа, без Шока на листах. Полное разрешение вспышки задействовано в локальном браузерном прогоне.
- PASS. Временный сценарий роста/поддержания. Ведущий делегировал физический итог Характера цели, рост пришёл только адресату, F5 сохранил эффект, постороннему размер не раскрыт. После обновления снимка игрок запросил продление, ПС списались только с NPC-заклинателя. Политика авто записалась, принудительное снятие источником не потребовало ПС.
- PASS. Ночное зрение, Дар воина и Сокрушение дошли до адресата. Поправка Сокрушения применена к выбранному пистолету, отдельно лежащий кинжал её не получил. Свет пришёл двум гостям, базовые параметры сцены сохранились.
- PASS. Исцеление сняло одну рану, показало одно положительное уведомление адресату и сохранило его после F5. Второй гость уведомление не получил.
- PASS. Сетевой контакт «Разрушительного поля» после адресного применения на себя. Ведущий подтвердил захват и внёс физический урон. Повторный захват в том же раунде не создал вторую реакцию или дополнительный расход ПС.
- Частично. Живое Превращение зарегистрировалось, форма показала естественную атаку и открыла выбор цели. Итог естественной атаки на ведущем в живом прогоне не подтверждён. Полные проверки естественной атаки, Тьмы, отказа, автоматической оплаты и впитывания выполнены штатными автономными или контролируемыми сценариями. Не зачтены как live фактическое автопродление, отказ, концентрация после впитывания, живой полный перезапуск ведущего и живой проход Тьмы. Один добавочный прогон роста остановился на доставке ответа цели, ранее успешный прогон применения и продления зафиксирован отдельно.

## Релизная проекция

PASS. Локальное дерево `4651f33d915d6650a92b9b5c6095f5ee57685ddf`, 35 разрешённых файлов, 32 runtime blob побайтно совпали с точным BASE. `python tools/release_guard.py <tree> --repo <checkout> --expected-build 274` принял всё дерево. README синтетический с версией 2.74, LICENSE/DISCLAIMER сохранены с main. Chromium smoke открыл именно проекцию на 390 и 1280 px, проверил импорт QR и локальное облачное демо. Подключение MQTT при демо не включалось. CLOUD‑04C остаётся BLOCKED для живого YDB, облачное демо не является production.

Следующий список проверен для отдельного согласования. Файлы исключены только в синтетической проекции. В удалённых ветках удалений не выполнялось.

<details>
<summary>168 путей из текущей main, исключённых в проекции</summary>

```text
.gitignore
ARCHIVE.md
AUDIT_b200.md
AUDIT_b212.md
AUDIT_b214.md
BRIEF.md
DESIGN_BACKLOG.md
HISTORY.md
POWER_AUDIT.md
PROJECT_INSTRUCTIONS.md
ROADMAP.md
START_HERE.md
STATE.md
package-lock.json
package.json
tools/audit-b200-probe.js
tools/browser-b191.js
tools/browser-b192.js
tools/browser-b193.js
tools/browser-b194.js
tools/browser-b195.js
tools/browser-b196.js
tools/browser-b197.js
tools/browser-b198.js
tools/browser-b199.js
tools/browser-b201.js
tools/browser-b202.js
tools/browser-b203-fix1.js
tools/browser-b203-wire.js
tools/browser-b203.js
tools/browser-b205.js
tools/browser-b206.js
tools/browser-b207-wire.js
tools/browser-b207.js
tools/browser-b208.js
tools/browser-b209.js
tools/browser-b210-wire.js
tools/browser-b210.js
tools/browser-b211-wire.js
tools/browser-b211.js
tools/browser-b212-wire.js
tools/browser-b212.js
tools/browser-b213.js
tools/browser-b214-wire.js
tools/browser-b214.js
tools/browser-b215-uifix2.js
tools/browser-b216.js
tools/browser-b217.js
tools/browser-b218.js
tools/browser-b219.js
tools/browser-b220.js
tools/browser-b221.js
tools/browser-b222.js
tools/browser-b223.js
tools/browser-b224.js
tools/browser-b225.js
tools/browser-b226-reactions.js
tools/browser-b227-camp.js
tools/browser-b227-closures.js
tools/browser-b228-powers.js
tools/browser-b232-summons.js
tools/browser-b234-castguard.js
tools/browser-b234-reaction-ui.js
tools/browser-b234-rest-draft.js
tools/browser-b235-initiative.js
tools/browser-b235-npc-ally.js
tools/browser-b235-special-cast.js
tools/browser-b236-power-plan.js
tools/browser-b236-power-wire.js
tools/browser-b237-defense-wire.js
tools/browser-b237-power-defenses.js
tools/browser-b237-scatter-wire.js
tools/browser-b238-local-cargo.js
tools/browser-b238-remote-cargo.js
tools/browser-b239-power-costs.js
tools/browser-b239-power-wire.js
tools/browser-b240-wreck-lifecycle.js
tools/browser-b240-wrecks.js
tools/browser-b242-actors.js
tools/browser-b242-farsight.js
tools/browser-b242-lower-wire.js
tools/browser-b242-slow-wire.js
tools/browser-b243-batch.js
tools/browser-b243-combat-ui.js
tools/browser-b245-integration.js
tools/browser-b247-deck-ui.js
tools/browser-b248-battle-recovery.js
tools/browser-b248-epoch-fence.js
tools/browser-b249-hand-powers.js
tools/browser-b250-compact-ui.js
tools/browser-b251-heal.js
tools/browser-b253-power-peace.js
tools/browser-b255-personal-transport.js
tools/browser-b256-quick-attack.js
tools/browser-b257-heal.js
tools/browser-b259-quick-attack.js
tools/browser-b261-compact.js
tools/browser-b262-ammo.js
tools/browser-b263-clock.js
tools/campaign-selftest.js
tools/hdr_report.json
tools/mqtt-b203.js
tools/mqtt-b221.js
tools/mqtt-b226-reactions.js
tools/mqtt-b227-camp.js
tools/probe17n.js
tools/probe_hdr.js
tools/probe_r18.js
tools/r17n_after.png
tools/r17n_before.png
tools/r17n_report.json
tools/r17n_summary.txt
tools/r17n_trace.txt
tools/r17y_check.txt
tools/r17y_selftest.txt
tools/r18_report.txt
tools/r39c.js
tools/selftest.js
tools/selftest.png
tools/test-b168.js
tools/test-b180-network.js
tools/test-b181-notice.js
tools/test-b183-powers.js
tools/test-b186-ui.js
tools/test-b188-storage.js
tools/test-b189.js
tools/test-b190-party.js
tools/test-b190-wire.js
tools/test-b191.js
tools/test-b192.js
tools/test-b193.js
tools/test-b194.js
tools/test-b195.js
tools/test-b196.js
tools/test-b197.js
tools/test-b198.js
tools/test-b199-wire.js
tools/test-b199.js
tools/test-b200.js
tools/test-b201.js
tools/test-b202.js
tools/test-b203-fix1.js
tools/test-b203.js
tools/test-b205.js
tools/test-b206.js
tools/test-b207.js
tools/test-b208.js
tools/test-b209.js
tools/test-b210.js
tools/test-b211.js
tools/test-b212.js
tools/test-b213.js
tools/test-b214.js
tools/test-b215-clock.js
tools/test-b215-property.js
tools/test-b215-ui456.js
tools/test-b215-uifix1.js
tools/test-b215.js
tools/test-b218.js
tools/test-b220.js
tools/test-b221.js
tools/test-b257-heal-unit.js
tools/test-b263-clock.js
tools/ui-choice-b211.js
tools/upgrade-b239.js
tools/upgrade-b241-brand.js
tools/upgrade-b242.js
tools/upgrade-b243-assets.js
```

</details>

## Чек-лист ручной приёмки после адресного исправления

- На телефоне открыть «Разрушительное поле» из изученных сил, применить на себя. В кампании подтвердить контакт или захват и один результат по цели. Проверить окно естественной атаки в форме.
- С ведущим и двумя тестовыми игроками применить Изменение размера с сопротивлением. Одному игроку проверить приватность состояния, источнику проверить запрос, расход ПС и снятие.
- Проверить Ночное зрение, Сокрушение на одном оружии, Дар воина и пометки областей Света/Тьмы. Принудительно завершить бой с незакрытой реакцией.
- Исцелить героя и проверить адресный заголовок, F5 и импорт кода правил в свежем профиле. Повторить запуск обновлённого тестового сохранения без сети.

Для повторной проверки после отдельного исправления достаточно обычного входа в «Разрушительное поле» на 390/1280 px и адресных живых сценариев из непроверенного списка. Команды для проверок поля/формы и поддержания: `node tools/browser-b272-remaining.js`, `node tools/browser-b270-maintenance-local.js`, `node tools/test-b272-remaining-network.js`, `node tools/test-b270-maintenance-network.js`, `node tools/test-b273-battle-fragments.js`. Расширения для живых сценариев и полнотекстовые логи остались во временном локальном каталоге `codex-b274-audit-env`. `main`, `develop` и рабочая копия владельца сверены с исходными указателями.
