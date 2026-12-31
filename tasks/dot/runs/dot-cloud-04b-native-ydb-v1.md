# dot-cloud-04b-native-ydb-v1

TASK_ID: dot-cloud-04b-native-ydb-v1
TASK_SHA: 29424b30b4f80fdfc37f8ad3bdb980eb24cfdf14
BASE_SHA: 6933d4d00cea852d71add5d59724282423d6358b
STATUS: DONE
RUN_ID: dot-cloud-04b-2026-12-31T11:50:57.379Z
UTC_STARTED: 2026-12-31T11:50:57.379Z

Ручной старт Юры, READY, точный BASE, интеграция b267 DONE, нет повторных запусков; отдельный локальный Codex без push разрешён. Только закрытый краткий CLOUD-04B, временные ресурсы, целевой расход до 1 ₽, без public Gateway/MQTT/runtime; проверка и cleanup обязательны.

UTC_PARTIAL_FINISHED: 2026-12-31T13:06:45.257Z
PARTIAL_DEVELOP_SHA: 0704b01760d2ca7d432639cd0973de67c566c11a
PARTIAL_TREE_SHA: bb1878de1d9590cad97102ff6ab0d7636f075af6
PARTIAL_REPORT_BRANCH: develop
PARTIAL_REPORT_PATH: CLOUD_04B_REPORT.md
PARTIAL_REPORT_BLOB_SHA: afe0530f20cee3d7f4d578c7dcf7a1c43a240605
PARTIAL_MAIN_SHA: f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1

INTERIM_BLOCKED: Яндекс запросил ручную проверку, после её прохождения владельцем удалённый браузер недоступен. По согласованию завершена локальная часть. 21 новой логической проверки + 161 целевая регрессия PASS, 60 equal comparison calls; private runner готов как локальный черновик. Native YDB/RU/GBh/IAM/billing SKIP. Ресурсы не создавались, расход испытания 0 ₽, main/runtime неизменны. Live этап возобновлять по отдельной команде владельца и актуальному BASE. Чужие записи сохранены.

UTC_RESUMED: 2026-12-31T13:10:14.195Z
RESUME_BASE_SHA: 0704b01760d2ca7d432639cd0973de67c566c11a
Повторный ручной приказ Юры после подтверждённого восстановления консоли. Продолжение того же зарегистрированного запуска, не новая задача; единственное изменение develop — собственная опубликованная локальная часть. Допуск: прежний лимит, scope, cleanup и запреты без изменений.

UTC_FINISHED: 2026-12-31T13:20:57.665Z
DEVELOP_SHA: 6654393c4bea534d33077a4fff76487d396b8ebf
TREE_SHA: 114530ef33524e56090372f775bc5213a245196c
REPORT_BRANCH: develop
REPORT_PATH: CLOUD_04B_REPORT.md
REPORT_BLOB_SHA: e4833b9060f87bcf65e224a1bf80945f46d07427
MAIN_SHA: f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1

DONE: 13/13 DDL, 12/12 native PK, 21/21 correctness PASS, 60 same responses (164 total application calls), independent readback PASS. 161/161 target cloud regression. Старый JSON median 52.70ms, compact 185.21ms; sampled aggregate ~1709 RU, 4 completed private Function calls, errors=0. Точные per-model RU/учтённые GBh и отсутствие полного scan не подтверждены, ограничения в отчёте. Cleanup verified: all baseline lists exactly equal, 160s, Cloud bill snapshot 0.00 ₽ payable. Main/runtime/build неизменны, production не открывался. Следующая задача не начата.
