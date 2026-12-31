# dot-cloud-02d-jwt-https-live-v1

TASK_ID: dot-cloud-02d-jwt-https-live-v1
TASK_SHA: c630a627c54172ba6da804d181644b5d02a1d28c
BASE_SHA: eed7330136e2e84d4b0fa053e9a8bc4fc2861c14
STATUS: DONE
RUN_ID: dot-cloud-02d-2026-12-31T02:02:23.243Z
UTC_STARTED: 2026-12-31T02:02:23.243Z

Ручной старт Юры, READY, точный BASE, нет активного или повторного запусĸа. Короткий JWT HTTPS-only стенд с согласованным остаточным PAYG риском, максимум 600 секунд, затем cleanup.

UTC_FINISHED: 2026-12-31T02:14:22.555Z
DEVELOP_SHA: ad2f7a0199113e59913861e0b2e66897cff8a349
TREE_SHA: c09927534a2ab8c2a44db05eb109ecc428650ec0
REPORT_BRANCH: develop
REPORT_PATH: CLOUD_02D_REPORT.md
REPORT_BLOB_SHA: 948f41642f367581c02e179a298857bae1518767
MAIN_SHA: f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1

CLOUD-02D: 30/30 живых HTTPS проверок, 36 клиентских вызовов, RTT min/median/mean/max 56/135.5/238/1305 мс из YC Cloud Shell. Monium подтвердил 26 Function executions (25 RPC + 1 seed), Gateway 401/403 не запускают Function, preflight 204. YDB RU rate 3 точки, интеграция ~169 RU (не биллинг). Gateway удалён первым, окно 30 секунд; Function, YDB, 2 SA и временные файлы удалены; повторный readback только старой диагностики. Баланс 0 ₽, грант 4000 ₽, к оплате 0 ₽, 30-day usage 0.0001 ₽ Monium, возможна задержка. 82 локальных PASS, синтаксис/diff/no secrets. Изменения только cloud/yandex и документация; main/runtime b265/Pages/data/MQTT неизменны. Браузерный F5, пользовательские сети, WSS, точная тарификация не проверены, production не разрешён. Следующий этап отдельно, не запущен.
