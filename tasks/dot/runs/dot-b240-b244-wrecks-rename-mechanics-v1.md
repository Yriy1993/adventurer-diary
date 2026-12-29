# dot-b240-b244-wrecks-rename-mechanics-v1

TASK_ID: dot-b240-b244-wrecks-rename-mechanics-v1
TASK_SHA: 2efd8c6fa40e090cd7d7efde333ed43545b2a673
BASE_SHA: 096497d0550d5844430e739a856c8115904b798f
STATUS: DONE
RUN_ID: dot-b240-b244-wrecks-rename-mechanics-v1-20261229T012650478Z
UTC_STARTED: 2026-12-29T01:26:50.478Z

Ручной старт по команде Юры. Main b211, develop b239, других IN_PROGRESS нет. Три этапа; без живого MQTT и смешанных версий.

## Этап 1 — b240
DEVELOP_SHA: 01ae016af67c4804c8ac47d4a484154ce817729e
TREE: 6a3346b10d0718276cf28cc9cb536efb288c5d43
REPORT: reports/DOT_b240_01ae016_dot-b240-b244-wrecks-rename-mechanics-v1_stage1.md
REPORT_SHA: 812a3c9cf3413348198d51bdb97d4e4a17f063c1
2418 PASS, 138 syntax, smoke 2.40, main неизменён. Переходим к переименованию.

## Этап 2 — b241
DEVELOP_SHA: ff07dc6d7d57ea51d6274c624e0229ba4489b167
TREE: 3818fa56cbb64d386a3cab1ec1be3cfa534bf04c
REPORT: reports/DOT_b241_ff07dc6_dot-b240-b244-wrecks-rename-mechanics-v1_stage2.md
REPORT_SHA: 7e055943d5ee1245a4410b33f4e9efdacfcf3184
2420 PASS (две миграции b240), 139 syntax, smoke 2.41. Переходим к ограниченному этапу 3.

## Этап 3 — b242, контрольная точка перед публикацией
Кандидат b242 в изолированной копии, tree bbcf8eb9a5b28ad7129938bf2143b3be7379fb62 (отчёт ещё будет дополнен). 26 новых адресных проверок PASS; 8 реальных миграций старых сохранений/PWA b211/b221/b225/b240 PASS. Изолированная повторная полная регрессия запущена после исправления совместимости выделенного тестового closure b203. Develop пока b241; b242 не опубликован. Main прежний. Не перезапускать параллельно.

## Этап 3 — b242 опубликована, итог
FINAL_DEVELOP_SHA: cb1be8de43f7f91e6d5ca814afd2721124feabae
FINAL_TREE: 2c2197d35a5d2f1555a48ff1c4c3f8c2af62965b
MAIN_SHA: 67793356150a7e6042b683400d5452c859faa1bc
STAGE3_REPORT: reports/DOT_b242_cb1be8d_dot-b240-b244-wrecks-rename-mechanics-v1_stage3.md
FINAL_REPORT: reports/DOT_b242_cb1be8d_dot-b240-b244-wrecks-rename-mechanics-v1_final.md
REPORT_SHA: 18d3fe1aeb29ff80be728fb894e543b82be544fe
UTC_FINISHED: 2026-12-29T02:02:06.758Z
2452 PASS = 2444 штатных + 8 миграций; 144 syntax, smoke 2.42, 0 ошибок/предупреждений. Все три этапа в согласованном ограниченном объёме выполнены; открытые ручные и сложные механики перечислены в матрице итогового отчёта. Main, data1–5, net.js и юридические документы неизменны. Независимая/ручная приёмка отдельно. Новую задачу не начинать.
