# dot-b273-historical-tests-v1
TASK_ID: dot-b273-historical-tests-v1
TASK_SHA: 64e8d273366a9903727375512a0440373d10354d
BASE_SHA: 0aeef52761c13eed742f3b4a7ea59b9a1184ce47
STATUS: DONE
RUN_ID: dot-b273-20270101T152900Z
UTC_STARTED: 2027-01-01T15:29:00Z
Ручной старт Юры. Main, облако, живой MQTT вне объёма. Bump только при доказанном runtime-исправлении.

UTC_FINISHED: 2027-01-01T15:41:45Z
DEVELOP_SHA: 4d390030be249219dc406425e1b8fe259de19f8d
DEVELOP_TREE: caccbba34e9a6756b64b384a1e351193a3f212c3
MAIN_SHA: 24fca7a84cea2118216f9cae80221fccea43235b
REPORT_PATH: reports/DOT_b273_historical_tests_v1.md
REPORT_SHA: 8e27a816cfde5bdf552fe9a63926566fc4fc7b26
REPORT_BLOB: 7accf22fa238f278720353eab4e35aa4dc1eb150
PASS: seven reconstructed historical fixtures 319 PASS on both b272 and candidate; 20/20 new controlled fragments (b272 13 PASS/7 FAIL); 735 direct regressions; 14/14 guard. Synthetic projected runtime tree 2e978dc12f0473c2f2a82db7b2f40e23f869d6e2 PASS (not release). Syntax, exact 19 blob/tree readback and staged diff-check PASS.
FAIL: two additionally probed historical b181-notice and b189 unchanged at base/candidate and outside task. SKIP: Chromium launch 77, executable absent; no live MQTT/YDB or mixed versions.
Решения по устройствам/поломкам/ремонтам/разрыву идеи/мастерским внесены в ROADMAP, не реализованы. Main не изменён. Следующая задача только по отдельному ручному старту; ручная приёмка отдельно.
