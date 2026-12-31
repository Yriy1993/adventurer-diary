# dot-cloud-02b-live-yandex-v1

TASK_ID: dot-cloud-02b-live-yandex-v1
TASK_SHA: 84b3fc36cc96d8c998edd90815de67a20ecfa667
BASE_SHA: d080b917915612b21574375949d7959561955d2b
STATUS: BLOCKED
RUN_ID: dot-cloud-02b-2026-12-31T01:21:36.244Z
UTC_STARTED: 2026-12-31T01:21:36.244Z

Ручной старт Юры, отдельный разрешённый временный контур. READY, точный develop, предыдущий BLOCKED, отсутствие активных запусков и собственного журнала подтверждены. До публичного входа обязательна предавторизационная защита/ограничение экспозиции; исходная диагностика неизменна.

UTC_FINISHED: 2026-12-31T01:36:24.958Z
DEVELOP_SHA: 48ae0a4eb9389b43080a5c90dd3c4a697063c5e0
TREE_SHA: 245d00c552911770e22d0aab1a00f89ccdba6a62
REPORT_BRANCH: develop
REPORT_PATH: CLOUD_02B_REPORT.md
REPORT_SHA: 48ae0a4eb9389b43080a5c90dd3c4a697063c5e0
REPORT_BLOB_SHA: 4103ff45a4b947e78353b1365e49d6f5bee37cf7
MAIN_SHA: f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1

Результат: native YDB + IAM-only private Function реально проверены: 28/28, 31 внутренних dispatch, отдельный вызов readback counter=3 revision=5 receipts=9 events=5 requests=25, внутр. avg51 ms. 51/51 регрессия CLOUD-01/02 локально. Публичный Gateway HTTPS/WSS BLOCKED: deprecated прежние rate limit, JWT не подтвердил защиту всего WS, SWS отдельный PAYG продукт/права вне согласованного контура. Gateway не создавался. Только временные YDB etn060r6lhv5685fqudj, Function d4ea5ds54o31alajf0tb, SA ajedrg9fvk0bb297aktt; все удалены, readback в списках только исходные diagnostic ресурсы. К оплате на момент after 0 ₽, исходное 0,00004 ₽ потребление не изменилось, задержка биллинга возможна. Полный отчёт и тестовый harness опубликованы одним fast-forward, runtime/BUILD/CACHE, main/reports/Pages, data1–5, MQTT, Диск, расписания и диагностика неизменны. F5 не проверено, бинарник Chromium отсутствует. Следующий пакет не стартовать.