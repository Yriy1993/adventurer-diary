# dot-b246-ui-acceptance-v1

TASK_ID: dot-b246-ui-acceptance-v1
TASK_SHA: d4764945c3a722a860be475a6f49225578b8333f
BASE_SHA: 1a64ccd650e77ccbdadd071701cab57340af825f
STATUS: DONE
RUN_ID: dot-b246-ui-acceptance-v1-20261229T144313903Z
UTC_STARTED: 2026-12-29T14:43:13.903Z
WORK_BRANCH: develop

Ручной старт Юры: адресная проверка UI b246, ограниченные UI правки b247 только при необходимости, проектная инструкция; main, живой MQTT, Codex и полный аудит исключены.

UTC_FINISHED: 2026-12-29T14:57:52.676Z
DEVELOP_SHA: bacac1c0b2f6a79f3f000c124479b156f8e2d495
DEVELOP_TREE: 913286146ab940c511b64ab81bd928d3444bca55
CANDIDATE_SHA: bacac1c0b2f6a79f3f000c124479b156f8e2d495
REPORT_SHA: 58d60454acf6b72a1978c4ad78d492a7aee0687b
REPORT_PATH: reports/DOT_b247_bacac1c_dot-b246-ui-acceptance-v1.md

Адресный UI-контроль завершён: 13 сценариев b246, 184 UI-проверки ширин, воспроизведён один дефект — две кнопки виртуальной колоды в бою кампании с локальными NPC. b247 исправляет только разметку app5.js; 6 целевых Chromium сценариев, 44 повторных UI-измерения, smoke 247 без ошибок, syntax/diff, PWA b246→247 и 25 ресурсов кэша PASS. Проектная инструкция обновлена. Main b211, data1–5, net.js неизменны. Живой MQTT SKIP; полная регрессия не запускалась. Скриншоты в отчёте. DONE не означает ручную приёмку. Останов, без запуска Codex.
