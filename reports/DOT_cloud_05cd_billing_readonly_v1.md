# DOT CLOUD-05C/D — read-only Billing Usage, b276 (без bump)

**DONE — 05C PASS и 05D PASS в согласованном ограниченном read-only объёме. Production/admission по-прежнему BLOCKED.**

TASK_ID: dot-cloud-05cd-billing-readonly-v1
TASK_SHA: e92ac0832e5a5277236ca81e36d788ee9cc89231
BASE_SHA: 650483b370f797dab23c813245b883e070024297
05C_SHA: 15f4652f52c5b6bb7388259e4b68c6db7fb96e18 / tree d8aaea9ab42bf55778e3a579e0340e822e2099ec
05D_CODE_SHA: b72a3705c2b705211ba4579d145575f0c8f6c649
05D_FINAL_SHA: 99faa1140b2f4bd1ba73f5e3b5f4556090a674cb / tree 2ae3ff887d800029761b4d3163a153fea742a279
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335 (b275 неизменна)

- 05C: [локальный отчёт](https://github.com/Yriy1993/adventurer-diary/blob/15f4652f52c5b6bb7388259e4b68c6db7fb96e18/CLOUD_05C_REPORT.md), 264 PASS (217 Python, 47 Node), checkpoint опубликован и записан IN_PROGRESS до account calls.
- 05D: [полный отчёт](https://github.com/Yriy1993/adventurer-diary/blob/99faa1140b2f4bd1ba73f5e3b5f4556090a674cb/CLOUD_05D_REPORT.md). Владение и существующие права подтверждены, никаких новых полномочий. 5/6 разрешённых report RPC, все transport SUCCESS, 3 первоначальных чтения выявили неподдерживаемые DAY timestamps (fail closed), точное исправление проверено на последней паре. Account/SKU gross/credit/expense exact match, gross 0.000457098 ₽, payable 0 ₽, console 0.00046 ₽/0 ₽ при UTC-aligned formula (rounded match, effective cutoff не подтверждён). Реальные daily anchors UTC+03 при documented UTC inclusive dates: partial/unverified, watermark unknown, не fresh. 4 SKU metadata подтверждены, RU row отсутствовала, Monium separate SKU включён в gross. GrantRemaining, forecast, observed RU, accountConsumed admission unavailable. Не вычитать грант дважды. 05A 300s/UTC+03 defaults, pause/resume и бюджет unchanged. SDK transport проверен локально, real read использовал existing Cloud Shell grpcurl и exact parser. GM-only normalized pair private ephemeral check PASS, player/bad JWT denied; no raw data persisted.
- Финальные проверки 222 Python + 47 Node = **269 PASS** (55 новых относительно 05B), отдельно ephemeral normalized pair PASS. 5 новых после 05C, exact trees 325→331→332 blobs, no deletions, только 2 server/test changes после checkpoint плюс docs; 10 unique changed files total: CLOUD_05C_REPORT.md, CLOUD_05D_REPORT.md, STATE.md, HISTORY.md, ROADMAP.md, cloud/yandex/billing_readonly.py, requirements-billing-readonly.txt, test_billing_readonly.py, test_billing_official_sdk.py, test_billing_contract.mjs. Runtime/BUILD/CACHE/data1–5/main/05A defaults, batch OFF unchanged. Все tree blob SHA сверены, разработка fast-forward parent chain (без force). Cloud resources/settings unchanged, no writes/paid activation/provisioning/live YDB/Function/Gateway/MQTT. Сеанс около 11 min, shell closed and original console filter restored.
- Следующий этап только по утверждённому заданию: lag-aware policy с доказанной границей периода, authoritative watermark, separate observed metrics/verified SKU catalog, durable conservative reserve, native guard/physical stop and least privilege; бюджетный ориентир 50 ₽ не hard cap. Не подключать demo к факту и не запускать автоматически.

Подробные официальные ссылки и тесты в двух pinned отчётах выше. Никаких идентификаторов аккаунта, private data/credentials/raw responses в отчёте.
