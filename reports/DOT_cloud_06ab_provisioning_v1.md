# DOT CLOUD-06A/B — итоговый отчёт, 02.01.2027
STATUS: DONE (оба локальных этапа PASS)
TASK_ID: dot-cloud-06ab-provisioning-v1
TASK_SHA: efe78ff1f6e2bfa1dc9b98a1f79224363d75e857
BASE_SHA: 8a06f6ba272cff6808c5b4970f67207d62db7158
06A_SHA: 57bf81c09064291fb3319feb5ddb5d3519f0befb (проверенная fast-forward контрольная точка, b277)
06B_SHA: 16baee5b1881ef3177a1ec04f6540b80f9596de8 (проверенный fast-forward от 06A, b277)
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335 (b275 неизменна)
Параллельное задание Codex b277 local finance не изменялось, интеграция отдельным решением.

- [06A: архитектура и официальные источники](https://github.com/Yriy1993/adventurer-diary/blob/57bf81c09064291fb3319feb5ddb5d3519f0befb/CLOUD_06A_REPORT.md)
- [06B: техническая реализация и проверки](https://github.com/Yriy1993/adventurer-diary/blob/16baee5b1881ef3177a1ec04f6540b80f9596de8/CLOUD_06B_REPORT.md)
- [STATE](https://github.com/Yriy1993/adventurer-diary/blob/16baee5b1881ef3177a1ec04f6540b80f9596de8/STATE.md) · [HISTORY](https://github.com/Yriy1993/adventurer-diary/blob/16baee5b1881ef3177a1ec04f6540b80f9596de8/HISTORY.md) · [ROADMAP](https://github.com/Yriy1993/adventurer-diary/blob/16baee5b1881ef3177a1ec04f6540b80f9596de8/ROADMAP.md)

06A: PASS в объёме design-only: официальный browser/yc init, краткосрочный IAM, новые Ya.ID OAuth для IAM не поддерживаются, отдельные runtime/gateway SA, protected issuer/JWKS/invite, least privilege and conditional secret store, 10-node bounded resource manifest, preflight/approval/ownership, costs/physical stop. Отдельно расчётный subtotal ~33,16 ₽ по ограниченному вымышленному сценарию без free/grant, без неизвестных storage/egress/logs/monitoring/rotation и pre-admission traffic; не обещание тарифа или платёжного потолка. 50 ₽ target, не hard cap. Real physical stop/native isolation/ingress protection/authoritative billing/issuer proofs remain BLOCKED.

06B: PASS local-only. Новый typed mock-only provider contract, immutable manifest and exact plan digest consent (one-use, TTL, scope), separate SQLite journal/provider, durable execution lock and per-install ownership claim, readback-first before retry (3 max), bounded 60s execution slice, 120s approval, order/deps, cancellation, partial rollback only exact owned IDs and delete receipts, ambiguity blocks, foreign assets preserved. Реальный отдельный процесс погиб после commit, restart recovered exact receipt; independent journals/instances tested. No credentials/no real API calls/no production. 06C/06D contract ready, not implemented.

Tests: 54 new local + 299 existing cloud Python + 51 Node + 21 release guard = **425 PASS**, 0 final FAIL. Syntax 5 new Python files; exact tree verification (352 files) only 9 changed phase B; phase A 4 docs. SKIP/out of scope: live native/actual cloud/account/payments, MQTT, UI/Chromium, full game regression, real deployment. No status claim for Codex work. Runtime, BUILD/CACHE, 05A defaults, existing finance modules, production fail-closed and batch OFF unchanged. Main remained b275.

Changed paths (06A): CLOUD_06A_REPORT.md, STATE.md, HISTORY.md, ROADMAP.md.
06B:
- STATE.md
- ROADMAP.md
- CLOUD_06B_REPORT.md
- HISTORY.md
- cloud/provisioning/orchestrator.py
- cloud/provisioning/__init__.py
- cloud/provisioning/contract.py
- cloud/provisioning/test_provisioning.py
- cloud/provisioning/mock_provider.py

06C and 06D only after separate task: recovery/cleanup and wizard; no further work started. Real creation and exposure require explicit owner approval, bounded costs and provider proof.
