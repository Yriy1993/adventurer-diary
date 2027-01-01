# CLOUD-04G
STATUS: BLOCKED
TASK_ID: dot-cloud-04g-native-benchmark-v1
TASK_SHA: 57aa3bba538635bd57adcc7feb525415f5f41c55 (blob 71e0db75941e8c9f4c681871d56019234a1c8359)
BASE_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670
RUN_ID: dot-cloud04g-20270101T203315638Z
START_UTC: 2027-01-01T20:33:15.638Z
Preflight; no resources created.

PREFLIGHT: PASS (5/5 local rehearsal, exact package, IAM/quotas/billing, baseline). MAX_CALLS: 9; worst billed runtime 1350s; active ≤600s + cleanup ≤300s; estimated 0.92335073 RUB before free (not hard cap). STAND_PREFIX: cloud04g-b8d0c6f815; START_UTC_NATIVE: 2027-01-01T20:36:41Z; WATCHDOG_DEADLINE: 2027-01-01T20:46:41Z. Single run started.

ASYNC_OPERATION_ID: d4e2u6qrijf6tdgprtqg
SUBMIT_UTC: 2027-01-01T20:37:27Z (rc=0, 1s). Independent polling pending; no resubmit.

END_UTC: 2027-01-01T20:43:34.046Z
STATUS_DETAIL: BLOCKED native full equivalence/comparable latency. Deployment 36s, SELECT1 27.8ms, 13 DDL/12 PK, seed PASS. JSON first 30/30 PASS (p50 54.35ms); second block ConnectionLost at prepare_query op_index=30, 0 completed; sequential/batch SKIP, no writes retried. Independent fresh readback confirms all five JSON receipts, no extra state. 5 calls total. Exact cleanup + independently refreshed baseline PASS 20:39:45Z. Aggregate billing 0.00052 RUB before and after; per-model RU/GiB-hours unavailable. Recommended financial protection; no automatic benchmark retry.
REPORT_SHA: 2346105e1eab0259c3ee8c28b4e816f6bdaf88bd
REPORT_BLOB: 7c163545f614b9c2ed66410788bc5c0a24d19522
REPORT: https://github.com/Yriy1993/adventurer-diary/blob/2346105e1eab0259c3ee8c28b4e816f6bdaf88bd/reports/DOT_cloud_04g_native_benchmark_v1.md
DEVELOP_SHA: a4ded830f9a9ddfc506c150838df660a1cd1e670
MAIN_SHA: 7034b7855d88022cf36abd779d1448f4aaca5335
