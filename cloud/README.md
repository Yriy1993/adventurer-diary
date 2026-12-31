# CLOUD-01: isolated foundation
See [architecture](../CLOUD_ARCHITECTURE.md) and [report](../CLOUD_01_REPORT.md).
Not imported by b265. No live adapters, credentials, provisioned resources, or real game or billing data.
- `contract.mjs`: normalized connection/scope, immutable operation/receipt envelope, provider and file method lists.
- `outbox.mjs`: scoped Storage-compatible single-writer queue; retain pending and terminal receipts, no automatic eviction; reject storage failure/stale writer.
- `session.mjs`: explicit connect/resume, receipt-before-retry, conflict fence, safe local pause.
- `mock-provider.mjs`: synthetic counter and in-memory server, testing only, no real authorization or DB guarantees.
- `finance.mjs`: snapshot validation, separate actual/estimated/unavailable measures, billing period/account scope and conservative alerts/pause.
- `test.mjs`: dependency-free tests, including reload via fresh storage and Node processes; run `node --test cloud/test.mjs` from repository root.
- `browser-test.mjs`: optional isolated localStorage browser reload test, requires existing Playwright dependency and available Chromium. Run `node cloud/browser-test.mjs` (optionally CHROMIUM_EXECUTABLE), only loopback, no provider connection.

Keep runtime dependencies separate; do not load these files into the app until a separately approved integration. No production guarantee of multi-tab atomicity; replace/lock the storage layer before integration, persist financial settings and reconcile terminal rejects explicitly.
