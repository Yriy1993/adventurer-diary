# dot-cloud-04f-async-package-v1
TASK_ID: dot-cloud-04f-async-package-v1
TASK_SHA: b709af04834e06594f05677edec5fc4e4181654c
BASE_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670
STATUS: DONE
RUN_ID: dot-cloud04f-20270101T200909787Z
UTC_STARTED: 2027-01-01T20:09:09.787Z
Ручной старт Юры: один полноценный async package, private IAM-only Function/isolated YDB/SA, минимальный smoke; без benchmark. До create preflight, local package проверки, watchdog, exact cleanup, бюджет ≤1 ₽. Develop/main не менять.
LIVE_PREFIX: cloud04f-1fc7dcb85d
WATCHDOG_ARMED: 2027-01-01T20:15:57Z; deadline 20:25:57Z
PRECREATE: exact baseline, dry cleanup and manifest PASS; one attempt, no resubmit.
OPERATION_ID: d4eb22cgnv445djbrdgm
SUBMIT: 2027-01-01T20:16:49Z -> 20:16:50Z (exit 0, 1s, pending; poll 20:16:51, pending)
UTC_COMPLETED_CHECKS: 2027-01-01T20:19:42Z
REPORT_SHA: 4c32a3a25348a5bedce90ebdb197a48c30e2171b
REPORT: reports/DOT_cloud_04f_async_package_v1.md
RESULT: PASS exact full original package, pinned import/handler local, one async submit 1 s, done/ACTIVE at 63 s, 1/1 existing prepare (SELECT1 24.63 ms, 13 DDL/12 PK, client 3814 ms, handler 2622.34 ms), cleanup exact + independent PASS. No benchmark or seed. Billing display 0.0004 RUB unchanged; isolated actual unavailable; window estimate 0.2041 RUB before free. Prior root cause UNKNOWN. Develop/main unchanged.
