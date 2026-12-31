# dot-cloud-03b-invite-session-v1

TASK_ID: dot-cloud-03b-invite-session-v1
TASK_SHA: 854c34c51d22fd5859d4094bfbf1489a4a997974
BASE_SHA: 9a91338397f3ad02c0fd8e61b23f33503b72013b
STATUS: DONE
RUN_ID: dot-cloud-03b-2026-12-31T02:42:34.855Z
UTC_STARTED: 2026-12-31T02:42:34.855Z

Ручной старт Юры, READY, точный BASE, нет иных активных или повторных запусков. Только изолированный CLOUD-03B, без облака, расходов, MQTT и изменений runtime.

UTC_FINISHED: 2026-12-31T02:48:46.072Z
DEVELOP_SHA: 2c1364597df2a4c852c3cd366e07fa4206ffc940
TREE_SHA: 17851d61ae2997b2c71aa40361351574d7c90de7
REPORT_BRANCH: develop
REPORT_PATH: CLOUD_03B_REPORT.md
REPORT_BLOB_SHA: 649cce669795e0d02b7d5b07f0cac176ca73d157
MAIN_SHA: f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1

CLOUD-03B DONE: изолированная локальная SQLite серверная выдача/preview/join/verify/revoke, scope/role/lease, атомарное поглощение и HMAC recovery того же bearer, retry после потери ответа и рестарта, ограничения попыток/срока/числа записей. 35/35 новых и 197/197 регрессий = 232 PASS. R39c legacy rules 28/26 FAIL как на b265/b266. Native YDB schema/transactions и future JWT bootstrap только документированный проект, SDK regression PASS; реальные YDB/Gateway/JWT issuer/provisioning/Chromium/mobile SKIP. Runtime BUILD/CACHE b266, main b265, data1–5, MQTT, Pages, reports, diagnostics, Диск, расписания и облачные ресурсы неизменны. Нет расходов и живых вызовов. Обязательные blockers: secure bootstrap/rotation/provisioning, trusted routing, native YDB/компактные projections/counters/receipts, финансовый контроль и browser/phone. Следующее задание не запущено.
