# CLOUD-06E-1 — сквозные локальные проверки · b278 (без второго bump)
TASK_ID: dot-cloud-06cde-local-wizard-v1 · 02.01.2027
06C: dd6e3c0a40fa82f92e5b1d2acc4de46a2ca780d3 · 06D: 4e84ca5377668c9847c51b2066f33f3c0c421fd8.
**PASS локального bounded synthetic lifecycle; не end-to-end провайдера.** 06E-1 начат после verified 06D и записи в журнал.
- 2 новых Python сквозных сценария: план → preflight → approval → partial → restart → ready → stop → restart → resume → full cleanup → независимый restart/readback (чужой ресурс сохранён); unknown create/deletion → readback → новая авторизация cleanup, никаких повторных операций без квитанции. Сравнение каждой фактической mock проекции с exact sanitized JSON cases. JS fixture structurally identical to JSON (no resource IDs, proofs or credentials); UI only consumes snapshots.
- Ordinary DOM (real app entry/list -> Cloud -> GM -> wizard, 41 checks) covers all 5 steps, draft back/forward/preflight/consent, happy, permission/budget/stale, partial/unknown/cancel/recovery, foreign/unknown cleanup, offline/remount, role/QR and real-save/network unchanged. 19 JS tests for state incl actual stale consent clock and storage namespace, F5 approved state reset, exact fixture parity and changed-plan controls. Targeted fix: invalid budget edit invalidates even already passing preflight, no stale consent.
- Existing finance and QR regression, no changing guard/UI model or real game/network. Strict synthetic-only module guards, PROD never enabled, batch OFF; exact source tree check. PWA b277→278 controlled SW old cache removed, exact cached bytes root/Pages (2), actual local committed stable projection 46 files BUILD 278, zero guard errors, stock main README; no server/provisioning Python/tests/secrets in candidate. Main itself not updated.
- New manual Chromium runner tools/browser-b278-wizard.js: actual app, 320/390/1280, normal clicks, no overflow checks, screenshot option WIZARD_SCREENSHOT_DIR, F5/offline/QR. **SKIP actual launch exit 77**: Playwright Chromium headless executable absent; system chromium wrapper also missing actual executable. No screenshot/layout/native-browser offline acceptance claimed. DOM/control SW do not substitute for visual checks. Updated finance browser runner build/cache to b278 for future manual test; not run due missing same executable. No attempt to bypass environment restriction.
## Final E-1 checks (stage-specific, not add to prior repeated tests)
| PASS | Count |
|---|---:|
| Existing cloud Python 13 suites including 05A–F/native recorder | 299 |
| Existing cloud Node 7 suites | 51 |
| b266 cloud fixtures | 24 |
| b266 actual DOM | 34 |
| finance actual DOM | 25 |
| b278 wizard actual DOM | 41 |
| b278 wizard JS/fixtures | 19 |
| E-1 Python synthetic lifecycle with independent readback | 2 |
| controlled offline root + Pages | 2 |
| actual local committed release projection (46 blobs) | 1 |
| **Total** | **498** |
Final FAIL 0. Syntax JS + Python PASS; 06C 77 tests and 06D 71 (incl 25 release guard and controlled SW); do not sum overlapping stages as unique checks. Native actual YDB/Gateway/Function/MQTT, account/CLI/prices/physical stop, live provider, full game regression and real visual browser/F5 SKIP/not in scope. All game data/BUILD/CACHE unchanged in E-1; b278 remains. 
## Owner visual acceptance (when convenient)
1. Open accepted develop b278 locally (not production cloud), verify badge 2.78 and swdeluxe278 after F5. Use synthetic/test character only.
2. «Сетевая игра → Облако → Я мастер → Настроить облако»; check compact width 320–390 and 1280, scroll, step labels and no overflow; click all five steps, provider alternative disabled, no password/credential fields; change budget/preflight, confirm/cancel.
3. Start normal demo, explicit continued creation, stop/resume, cleanup with separate confirmation. F5 at approval must show new preflight, at partial/ready/cleaned retains safe snapshot without executing; offline toggle and restore, no auto replay. Test permission/budget, stale and unknown/cleanupUnknown scenarios, actual clear reason; unknown requires readback and separate consent; foreign collision no adoption/deletion.
4. Verify finance card remains separate and unchanged (explicit pause/receipt/resume); QR demo invite/preview as player, no wizard or finance private values. Check real character save unchanged. No real account login, cloud resource creation, payment or MQTT.
## Next gates
Do not start 06E-2. Real provider auth/least privilege/issuer, native isolation and authoritative cutoff/measurement/tariff calibration, externally physical ingress stop/pre-admission/external expense bounds and separate explicit cost consent still required. 50 ₽ target not hard cap, production fail closed, no actual account changes. Main b275 remains.
