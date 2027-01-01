# CLOUD-05G — b277, локальная интеграция финансового интерфейса
02.01.2027 · TASK dot-cloud-05fg-financial-integration-v1 · PASS local.
База/контрольная точка 05F: b4573eb20395b212d26e260f164008eb9474f893. Main b275 не меняется.

## Реализация
- Существующая вкладка «Облако → Квоты и расходы», без нового раздела. Компактные свёрнутые подробности; мастер видит финансовый контракт v1, игрок только собственную очередь и безопасный статус.
- financial-fixtures.mjs — точная статическая проекция JSON 05F (автоматический equality test), полученная из fixture gateway, без сетевого доступа. Сценарии normal, 70/90, forecast unavailable, limit, stale/unavailable, external, lost/recovered, independent permanent stop. Это вымышленные снимки, не реальная authority. Не создан второй ledger; локальный presentation-only gate сравнивает следующий гипотетический резерв со статической оценкой, не пересчитывает уже записанные операции.
- Billed preliminary account/SKU, exact Decimal strings, scope account, UTC selection и DAY UTC+03, независимые fetch timestamps, watermark unavailable, synthetic authoritative cutoff, local observed counters, uncovered/covered/inflight/recovery, external observed/upper/prior carry, conservative upper estimate, unknown exact combined total. Gross/payable/grants раздельно, RU отсутствует (не ноль), storage units GiB*h vs GiB-month, справочные квоты не остатки; forecast недоступен. Нет сложения биллинга с оценкой как факта.
- Локальная настройка месячной цели 50 ₽ (2–1000), порогов 70/90/100 (два возрастающих целочисленных 1–99, 100 фиксирован), следующего резерва 0,20–1 ₽. Не изменяет реальную policy. Нет автоматического снятия паузы; ручное подтверждение с повторной проверкой и fence, ограниченная сверка exact receipts, отсутствующий receipt оставляет операцию в очереди; никакого submit/replay. Необратимый стоп сохраняется при F5. Новое demo sessionStorage namespace не изменяет старые b276 данные/игровые сохранения/QR.
- BUILD/CACHE/selftest 277, 8 client-only ESM precache, version-aware release allowlist; server/test artifacts запрещены в stable projection. Main, data1–5, игровая логика, MQTT, реальные облачные ресурсы/настройки/оплата и Codex не изменялись.

## Проверки (точечно, не full game suite)
| PASS | Количество |
|---|---:|
| Python: 13 suites, включая 05A–05F, SQLite и native SDK recorder | 299 |
| Node: 7 suites (contract/session/outbox/financial demo/adapter/WS/billing) | 51 |
| b266 cloud fixtures | 24 |
| b266 DOM ordinary app | 34 |
| b277 finance DOM ordinary app, role/QR/config/recovery | 25 |
| Controlled service worker, root + Pages, exact offline bytes | 2 |
| Release guard unit tests | 21 |
| Actual local committed release projection, 44 blobs, BUILD 277 | 1 |
| **Итого** | **457** |

FAIL: 0 финального прогона. SKIP: реальный Chromium 390/1280, геометрия/no overflow, visual acceptance и реальный browser offline/F5 (launch exit 77: executable отсутствует; DOM и controlled SW не заменяют эти проверки). Native YDB/Function/Gateway/MQTT, production billing/financial enforcement, actual cloud resources, full game regression — не выполнялись по ТЗ. Статические fixtures не доказывают реальный учёт.

## Остаточные риски и граница дальнейших задач
Нативный transaction/isolation и физический provider kill-switch не проверены, pre-admission ingress может стоить денег, authoritative watermark/оперативный meter/coverage/individual costs и external usage не доказаны в production. 50 ₽ — ориентир, не гарантированный предел. Сохранены 05A defaults, batch OFF и production fail closed. Следующий отдельно согласуемый CLOUD-06 — bounded provisioning design без развёртывания: least privilege/IAM, account-wide lock and identity, physical stop, tariff/receipt and meter calibration, native isolation plan and expense controls. Не начат.
