# Начало работы с проектом — b290

Срез кода: develop b290 `441880d989915963bdb0289b3135d62fe2732fc2`, main b275 `7034b7855d88022cf36abd779d1448f4aaca5335`. b290 — адресный технический PASS, не ручная приёмка. Полный UI, живой MQTT, настоящий облачный провайдер и реальные сейвы не проверены. Отчёт: [Codex b290](https://github.com/Yriy1993/adventurer-diary/blob/c062cdd457797bf8daa077dfcac680e1bddd3ad3/reports/CODEX_b290_integrate_property_scenes.md); [Дот b285–289](https://github.com/Yriy1993/adventurer-diary/blob/904f012d4cfa6a9e16c90423984beaafc2a0bc60/reports/DOT_b285_b289_mechanics.md).

Юра — владелец, ведущий и тестировщик. Savage Worlds Deluxe, русский язык, vanilla JS PWA. Источник истины — GitHub develop. Перед работой сверить HEAD, STATE, ROADMAP, PROJECT_INSTRUCTIONS, HISTORY и очередь tasks. Дот и Codex получают задания через LATEST, ручной старт; main только по явному разрешению. Следующие этапы: согласовать остаточные вопросы сцен/ловушек/наград/генераторов, адресный UI gate, облачный бой. Подробный актуальный backlog в ROADMAP. 

## Исторический материал (не текущая инструкция)
# Переход на новый аккаунт — b192

Актуальное название проекта: «Блокнот приключенца» / Adventurer's Notebook (b241). Текущий статус develop, main и проверок см. в STATE.md. Ниже сохранена история предыдущего перехода; архив TEST не является текущим ТЗ. Для свежего статуса читай STATE.md.

Историческая запись (b221): сборка для приёмки b221 в develop, [TEST_b219.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b219.md), [TEST_b220.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b220.md), [TEST_b221.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b221.md). Main остаётся b211.

Историческое исправление лагерей: b220 / [TEST_b220.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b220.md). Main остаётся b211, b221 утверждена отдельно в том же пакете.

Историческая проверка: b219 в develop, [TEST_b219.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b219.md); b220–b221 утверждены, main отдельно. Исторический текст ниже относится к миграции b192.
26 декабря 2026. Стабильная опубликованная сборка b192. На момент фиксации код main/develop одинаков: c73f9d6be43e7c8295c1c924652d4f12ff943da4. После документационного коммита SHA веток изменится, номер приложения нет.

1. Распакуй архив локально. Создай проект Savage Worlds в новом ChatGPT. Скопируй PROJECT_INSTRUCTIONS.md в инструкции проекта.
2. Из docs и [архива исторических тестов](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/MANIFEST.md) загрузи отдельными файлами BRIEF.md, ROADMAP.md, START_HERE.md, PROJECT_INSTRUCTIONS.md, STATE.md, HISTORY.md, [TEST_b192.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b192.md), POWER_AUDIT.md. [TEST_b159.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b159.md) — исторический регрессионный чек. ARCHIVE.md — старые волны при необходимости. historical/b159 не загружай как актуальную инструкцию.
3. Из library загрузи оригиналы материалов (сначала Dnevnik_Avantyurista.pdf и нужные дополнения Deluxe). При лимите пространства оставь остальные локально. ZIP — для переноса/разархивации, не полагайся на автоматическое чтение вложенных PDF.
4. Подключи GitHub на новом аккаунте: https://github.com/Yriy1993/adventurer-diary . Проверь права чтения и записи в develop (чтение не доказывает запись). Не выдавай токены в чат. При 403/нет доступа используй локальный Codex/Cline либо вручную загрузи свежие документы. Не создавай пробный коммит без разрешения.
5. Сверь SHA и текущую сборку, прочитай актуальные STATE/HISTORY/ROADMAP из develop; не возвращай старое состояние. Сравни ветки и убедись, что незавершённых параллельных изменений нет. Сохрани локальный экспорт персонажей/кампаний отдельно: этот архив не содержит пользовательские runtime-сейвы/данные браузера и не переносит авторизации/подписку/память аккаунта. Не очищай localStorage при обновлении.
6. Проверь b192 по короткому [TEST_b192.md](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/TEST_b192.md), если ещё нет отчёта. Ручная приёмка пока не зафиксирована, автоматические 461 — отчёт Дота. Реальная игра с друзьями позже. Если пришли новый отчёт, используй его, не проси повторять.
7. Следующая разработка b193 (контейнеры/транспорт) только по команде Юры, далее ROADMAP. main не трогать без нового разрешения, data1–5.js не редактировать.

Ссылки на актуальные документы:
- https://github.com/Yriy1993/adventurer-diary/blob/develop/BRIEF.md
- https://github.com/Yriy1993/adventurer-diary/blob/develop/STATE.md
- https://github.com/Yriy1993/adventurer-diary/blob/develop/HISTORY.md
- https://github.com/Yriy1993/adventurer-diary/blob/develop/ROADMAP.md

## Первое сообщение (скопировать)
Продолжаем проект «Дневник Авантюриста» для Savage Worlds Deluxe; переношу контекст с другого аккаунта. Прочитай все актуальные документы (BRIEF, ROADMAP, PROJECT_INSTRUCTIONS, START_HERE, STATE, HISTORY, TEST_b192, POWER_AUDIT). Сверь доступ к GitHub Yriy1993/adventurer-diary и обе ветки, библиотеку правил и актуальные SHA. Кодовая контрольная точка b192 c73f9d6be43e7c8295c1c924652d4f12ff943da4, main и develop; b192 опубликована по моему разрешению после автоматических проверок, ручная приёмка пока отдельно. Следующая согласованная задача b193 — общие контейнеры, транспорт и распределение вещей по ROADMAP. Не меняй код и не делай коммиты до моей команды. Коротко сообщи, всё ли доступно, есть ли расхождения или недостающие данные. Не повторяй уже согласованные вопросы.
