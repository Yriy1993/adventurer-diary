# Блокнот приключенца · Adventurer's Notebook (Deluxe)

PWA-приложение для создания и ведения персонажей настольной ролевой игры Savage Worlds Deluxe. Работает в браузере, устанавливается как приложение на телефон, поддерживает офлайн-режим.

## Как запустить

Откройте `index.html` в браузере. На мобильном устройстве можно установить как PWA через меню браузера («Добавить на главный экран»).

## Возможности

- Лист персонажа по правилам Deluxe: характеристики, навыки, силы, снаряжение, раны и состояния.
- Режим правки раскладки интерфейса: блоки можно двигать, скрывать и возвращать на место.
- Окно мастера боя: карточки бойцов, инициатива по картам, счётчики и таймеры состояний.
- Лавка снаряжения.
- Генератор монстров.
- Таблицы боя.
- Заметки.
- Правила стола.

## Сборка

Текущая разрабатываемая сборка develop: b276 (стабильная main: b275; b276 ещё не выпущена) (история и статус — [STATE.md](STATE.md)).

b276 — локальное демо квот и расходов мастера, безопасная пауза и сверка квитанций; реальные облачные расходы не подключены. [Отчёт](CLOUD_05B_REPORT.md).

b275 — исправление обычного входа в Разрушительное поле и сборки снимков после перезапуска ведущего; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b275_release_fixes_v1.md).

b274 — реестр и автоматические проверки, точечные исправления QR и уведомлений; [реестр](TEST_REGISTRY.md), [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b274_test_inventory_v1.md).

Автономные проверки: `python tools/run_tests.py --group quick` или `--group full` (внешние сервисы не запускаются).

b273 — исторические тесты и надёжность фрагментов боевого снимка; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b273_historical_tests_v1.md).

b272 — Свет/Тьма, Разрушительное поле, сетевое Превращение; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b272_remaining_powers_v1.md).

b271 — Ночное зрение, Сокрушение, Дар воина; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b271_darksight_smite_warrior_gift_v1.md).

b270 — единое поддержание сил и концентрация; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b270_power_maintenance_v1.md).

b269 — Увеличение и Уменьшение; [отчёт](https://github.com/Yriy1993/adventurer-diary/blob/reports/reports/DOT_b269_growth_shrink_v1.md).

b268 — интегрированная сборка, ручная приёмка отдельно. [Отчёт Codex](https://github.com/Yriy1993/adventurer-diary/blob/fa2a4984392fa1ae030aa8bbc01a60d29cbcb1c3/reports/CODEX_b268_29ba810.md).

b265 — штатная перезарядка из карточки руки и памятка бойца в «Действиях». [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b265.md).

b264 — панель действий PC и полноценных NPC из порядка хода. [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b264.md).

b258 — компактные пиктограммы выбора стрел. [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b258.md).

b253 — фактические эффекты и мирное применение. [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b253.md).

b250 — компактный бой, союзники и гараж. [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b250.md).

b249 — единый адресный каст сил через руку PC/NPC, безопасные мирные заявки. [Проверки и матрица](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b249.md).

b248 — восстановление авторитетного состояния боя после обычного и принудительного завершения, F5 и повторного начала. [Проверки](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b248.md).

Исторические файлы TEST_b159–265 (включая варианты) сохранены побайтно в [архиве reports](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/MANIFEST.md). По старым именам в истории, брифах и инструкциях используйте этот указатель.

Ранее проект назывался «Дневник Авантюриста». Репозиторий и адрес GitHub Pages не менялись; старые сохранения совместимы.

Перед будущим переносом в main обязательно выполнить [проверку дерева кандидата](RELEASE_CHECK.md).

## Примечание

Проект для личного использования. Не коммерческий продукт. См. [юридическое уведомление](DISCLAIMER.md).
