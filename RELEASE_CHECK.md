# Проверка стабильного релиза — обязательный ручной шлюз

**b284:** точный дополнительный runtime-файл `generators.js` обязателен в обычных CORE и SHELL, запрещён в прежних сборках. Авторизованный локальный cloud demo остаётся на контракте загрузки b281 (серверный allowlist и guard неизменны), новый модуль в нём не подключается. Обновлён release guard; только проекция, не разрешение на main.


С 01.01.2027 ветки имеют разные назначения: `develop` — весь проект, исходники облака, тесты и рабочая документация; `main` — только утверждённый пользовательский выпуск; `reports` — доказательства и архив; `tasks` — очередь. Это инструкция будущего выпуска, **не разрешение на выпуск b268**. Текущая housekeeping main b265 сохраняет старые служебные файлы, кроме специально архивированных TEST; они не должны переходить в следующий чистый release tree. Тесты, инструменты и серверные исходники остаются в develop. Ветку reports/tasks никогда не сливать с приложением.

## Политика разрешённого дерева

Проверка `tools/release_guard.py` (Python 3.9+, Git, без внешних библиотек) читает **полный** Git tree конкретного commit/tree SHA, включая неизменённые и вложенные пути. Не сканирует рабочую копию или только diff, не выполняет код кандидата, не пишет Git refs, не запускает сеть.

- Обязательные PWA-файлы: `index.html`, `reset.html`, `sw.js`, `manifest.webmanifest`, CSS, иконки; `data1–5.js`, `app1–7.js`, `net.js`, `party.js`, `campaign-public.js`, `ui-*.js` (три точных имени), `pako.min.js`, `jsQR.min.js`, локальные `serve.py` и `start.bat`. Список сверяется с фактическими CORE/SHELL загрузчика, manifest и локальным запуском; встроенная диагностическая страница/сброс кэша сохраняются. `cloud-connect.js` — клиентская PWA-заготовка в b266+, обязательна в CORE и SHELL там, где она используется; это не серверные исходники. С b276 добавлены строго семь клиентских ESM-файлов: `cloud/contract.mjs`, `cloud/finance.mjs`, `cloud/session.mjs`, `cloud/outbox.mjs`, `cloud/mock-provider.mjs`, `cloud/financial-guard.mjs`, `cloud/financial-demo.mjs`. Они нужны только локальному демо; проверяются точные имена, импорты и SHELL, не входят в classic CORE. С b277 к ним добавлен `cloud/financial-fixtures.mjs`, а с b278 — `cloud/provisioning-wizard.mjs` и `cloud/provisioning-fixtures.mjs`. Они входят в клиентскую проекцию и SHELL по правилам `release_guard.py`. Другие файлы `cloud/`, в том числе весь серверный `cloud/yandex/` и тесты, запрещены.
- Разрешённые пользовательские документы: README, LICENSE, DISCLAIMER (обязательны), HISTORY (опционально, только пригодная для пользователя история), локальный .gitignore (опционально). Рабочие STATE/ROADMAP/BRIEF/AUDIT/PROJECT_INSTRUCTIONS, исторические TEST, каталоги tools/cloud/diagnostics/reports/tasks (кроме точных клиентских ESM-файлов выше), package/lock для тестовой среды, артефакты и неизвестные пути не включать в новый стабильный кандидат. Точная декларация имён в скрипте; добавление нового runtime-файла требует отдельной проверки зависимости и явного обновления allowlist в develop. Не обходить её шаблоном '*'.
- Любой неизвестный путь, включая ранее присутствовавший или скрытый/вложенный файл, не обычный Git blob (symlink/submodule), отсутствующий обязательный файл, неразрешённая зависимость, несогласованные BUILD/CACHE и битая относительная ссылка README — отказ. Проверяются высокоуверенные сигнатуры секретов внутри разрешённых файлов без вывода значения; это **не гарантия обнаружения всех секретов**. Ручная проверка изменённых файлов/диффа на реальные данные, ключи, пароли, JWT и IAM обязательна. Не передавать секреты в Git вообще.
- README стабильного выпуска должен описывать принятый build, ссылаться на архив/релизные данные или внешние закреплённые версии; не оставлять локальные ссылки на исключённый STATE и другие рабочие документы.

Исторические TEST_b159–265 сохранены с исходными байтами и двумя provenance в [архиве](https://github.com/Yriy1993/adventurer-diary/blob/8b9aa5757efa551cbe77270211c86c48bdf9b268/historical-tests/MANIFEST.md), в том числе TEST_b159 и TEST_b203_fix1. Путь/commit/blob SHA дают воспроизводимый источник.

## Процедура только после отдельной приёмки Юрой

1. Получить точный SHA принятой develop и ожидаемый текущий SHA main, проверить отсутствие других активных работ, чистоту рабочей копии. `git fetch origin --no-tags`, `git status --porcelain`, `git rev-parse origin/main origin/develop`. При расхождении остановиться. Сохранить отдельный чистый worktree на main для кандидата (например `git worktree add -b release/bNNN <candidate-dir> <expected-main-sha>`). Отдельный чистый develop worktree с доверенной версией guard — источник инструмента и проверенных файлов, не целевой release.
2. Сформировать **снимок** принятой сборки на базе точной main, не слепой merge всей develop. Из утверждённого SHA восстановить только проверенный список runtime-файлов (пример `git restore --source=<approved-develop-sha> --staged --worktree -- <explicit-runtime-paths>` в рабочей копии кандидата). Привести README к стабильной версии, LICENSE/DISCLAIMER и пользовательские документы сохранить. Если для нового чистого релиза требуется убрать ранее оказавшиеся в main служебные файлы, проверить/согласовать точный список, убедиться, что они сохранены в develop/reports и не runtime; явно исключить только эти пути в release worktree (`git rm -- <explicit-approved-paths>`). Не применять глобальную чистку, reset, stash, rebase или force; не удалять тесты из develop. Эта housekeeping задача не удаляла такие файлы. История main (включая main-only README/Pages commit) остаётся предком нового commit; SHA develop и его дерево указать в сообщении релиза. Слияние истории develop не обязательно для релизного снимка; не использовать обычный merge без контроля всей конечной проекции.
3. Сверить staged diff: `git diff --cached --name-status`, `git diff --cached --check`; проверить точное равенство Git blob SHA каждого runtime-файла с принятой develop, BUILD/CACHE, лицензии и данных. Если появилось новое runtime-имя, обновить allowlist только в develop и заново протестировать. В будущей release копии выполнить обязательную проверку **до коммита** (пример PowerShell, путь к доверенному develop worktree подставить, NNN — согласованный номер):

   ```powershell
   $tree = git write-tree
   if ($LASTEXITCODE -ne 0) { throw "Cannot create candidate tree" }
   python "<develop-worktree>/tools/release_guard.py" $tree --repo . --expected-build NNN
   if ($LASTEXITCODE -ne 0) { throw "Release guard failed" }
   ```

   Выполнить согласованные адресные проверки и smoke именно этого снимка; не считать guard тестом игровой механики и не запускать живой MQTT без отдельного согласования. После коммита повторить проверку по **полному** `git rev-parse HEAD`, убедиться, что его `^{tree}` совпадает с проверенным staged tree и рабочая копия чиста.
4. Перед разрешённой публикацией сделать свежий fetch, убедиться в неизменности ожидаемого main и `git merge-base --is-ancestor <expected-main-sha> <candidate-sha>` (код возврата 0); проверить журнал/разрешение на конкретный build, выполнить **обычный** fast-forward `git push origin <candidate-sha>:refs/heads/main` без force. При конфликте/смене main не продолжать. После push повторно fetch, сверить origin/main, SHA/tree, runtime blobs и статус Pages по возможности. Не менять Pages, права или workflow без разрешения.
5. [Тесты guard](tools/test_release_guard.py): `python tools/test_release_guard.py` из develop. Отдельно проверять весь реальный кандидат. Это обязательный шаг инструкции для человека/агента, **не** серверная branch protection или required check GitHub; прямой push вне процедуры технически всё ещё возможен. Настройка принудительного правила — отдельное решение владельца.

## Синхронизация локальных веток Windows после housekeeping

Сначала сохранить незакоммиченные изменения как самостоятельную работу владельца; не применять автоматические reset/stash/force. Следующие команды выполнить самому или отдельным Codex только по команде Юры:

```powershell
git status --porcelain
git fetch origin --no-tags
git branch -vv
git rev-parse origin/main origin/develop
git merge-base --is-ancestor develop origin/develop
# продолжать для develop только если код возврата 0 и status пуст:
git switch develop
git merge --ff-only origin/develop
git status --porcelain
git merge-base --is-ancestor main origin/main
# продолжать для main только если код возврата 0 и status пуст:
git switch main
git merge --ff-only origin/main
git status --porcelain
git rev-parse main origin/main develop origin/develop
```

При расхождении/отсутствии локальной ветки/грязном дереве или занятой ветке в другом worktree остановиться, ничего не перезаписывать, показать SHA и `git log --left-right --oneline main...origin/main` (или develop). Отчёты доступны по ссылкам; ветки reports/tasks с кодом не сливать. Владелец может затем вернуться в нужную ветку; на его Windows машине эта задача ничего не выполняла.
