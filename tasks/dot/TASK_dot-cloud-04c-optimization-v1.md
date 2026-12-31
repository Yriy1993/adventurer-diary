# CLOUD-04C — оптимизация compact persistence
TASK_ID: dot-cloud-04c-optimization-v1
BASE_SHA: 6654393c4bea534d33077a4fff76487d396b8ebf
TARGET_BUILD: 267 (без bump)
APPROVED_BY: Юра (31.12.2026, прямая команда в чате вне очереди)
ROLE: AUDIT_AND_DEVELOP

Владелец прямо попросил оптимизировать выявленные в CLOUD-04B дорогие roundtrips (500 vs 120 logical statements), сохранить безопасность и повторить тот же ограниченный тест скорости и расходов. Отчёт CLOUD_04C_REPORT.md в develop, отметить инициативу владельца. ТЗ фиксируется Дотом для прозрачности; LATEST и чужие задания не менять. Сначала локальное сравнение и регрессии, затем только ранее разрешённый краткий private IAM Function/YDB proof с синтетикой, ≤1 ₽ расчётно, ≤400 прикладных вызовов, временные ресурсы и verified cleanup. Не создавать Gateway/WSS/VM/SWS/платные подписки, не трогать диагностику. Только cloud/ и документация (STATE/HISTORY/ROADMAP), main/runtime/BUILD/CACHE/data1–5/MQTT/Pages/реальные сохранения/расписания неизменны. Codex локально без push может продолжать. Измерить roundtrips, actual latency/RU и сравнить с 04B; при неопределённости не выдумывать. Один проверенный fast-forward develop, собственный журнал и остановка.
