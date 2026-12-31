# CLOUD-03C — защищённый bootstrap и JWT игровых сессий
31.12.2026 · BASE_SHA 2c1364597df2a4c852c3cd366e07fa4206ffc940 · **b266 без bump**. Только локальный проверяемый пакет, без HTTP listener и развёртывания. Main b265 неизменна.

## Реализовано
- `cloud/yandex/bootstrap.py`: действительный локальный issuer RS256 (PyJWT 2.13.0, cryptography 50.0.0, RSA 2048). Приватная выдача synthetic master credential, авторизованная выдача invite + bootstrap JWT. Отдельные aud/scope, exact iss/kid/alg/iat/exp/profile, bootstrap sub=hash(code), game sub=hash(независимого bearer); серверный scope/role/account/campaign и lease/revoke в существующем SQLite 03B transaction. Никакого OAuth/IAM, публичного sign/prepare или client-supplied role. Только verify аналог RPC, не игровая синхронизация.
- Один полный envelope для QR и ручной вставки, отдельный от UI demo. Проверка заранее доверенного профиля, signature/code binding и неподменного origin/issuer; **никаких URL из приглашения, динамической загрузки JWKS или сетевого запроса**. Синтетический profile принимает только HTTPS .invalid, реальное first-contact доверие требует отдельного provisioning/согласования.
- Preview → join → game JWT → verify → refresh/revoke для двух самостоятельных клиентов. Atomic join старого 03B сохраняется: разные claimant'ы не удваивают сессию; replay с тем же proof после потери ответа и рестарта восстанавливает прежние ID/bearer. Game JWT <=45 s, bootstrap <=120 s; refresh только при ещё действующем JWT и bearer, не продлевает session TTL. После expiry — отказ, будущий безопасный recovery отдельно; не выдавать новую сессию автоматически.
- Ротация активной signing pair и old public key с ограниченным overlap <=120 s, запрет неизвестного kid, немедленный retire старого ключа. Прямой logout/revoke проверяется независимо от JWT. В `invite_sessions.py` добавлен private operator revoke/stop вне публичных счётчиков/deadline; stop атомарно отзывает все локальные credentials, сохраняется после рестарта. Нет клиентских operator routes.
- Полный контракт, ограничения, рекомендуемый порядок следующих пакетов: [cloud/yandex/BOOTSTRAP.md](cloud/yandex/BOOTSTRAP.md). `requirements-bootstrap.txt` отдельно от deployed SDK. Никакого изменения main, основного runtime, BUILD/CACHE, b266 demo UI, data1–5, MQTT, Pages, diagnostics, Диск, reports, расписаний, Gateway spec и старого CLOUD-02 server. Все ключи и данные синтетические и эфемерные; никакой стоимости в рамках работы.

## Фактические проверки
| Группа | Результат |
|---|---|
| `python cloud/yandex/test_bootstrap.py` | **36/36 PASS**. Реальная криптобиблиотека: подмена подписи, none/HS, kid/header injection, iss/aud/scope/profile/exp/iat/лишние claims, duplicate JSON, неверный code/bearer, чужая кампания/роль, изоляция account даже с подписанным wrong-profile token, routing fail closed, expired bootstrap/game, refresh/TTL, revoke/lease, независимые клиенты, join race разных/одинаковых proof, join/revoke race, retry после потери ответа и рестарта (в том числе отдельный процесс с доверенной передачей synthetic key по pipe), signing-key overlap/retirement/утрата, только public JWKS, rate и отдельный emergency revoke/stop при исчерпанной квоте, секреты отсутствуют в SQLite. |
| CLOUD-03B | 35/35 локальных SQLite transaction/contract PASS, включая caps/replay/restart/atomic rollback. |
| CLOUD-01/02 | Python server 19/19, JWT handler 5/5, SDK 3/3 (pinned ydb 3.40.1, mock/signatures), Node contract/adapters/local loopback WS 31/31 = 58/58. |
| CLOUD-03A | b266 model 24/24, DOM LinkeDOM 34/34, SW VM 6/6 = 64/64. Синтетические QR/scanner/network/cache; не физическая камера/Chromium. |
| Автономные | b263 clock 23/23, b221 37/37, b220 15/15 = 75/75. |
| Legacy R39c | forced legacy/unknown-ref/item OK; `FAIL rules: keys 28/26` совпадает с b265/b266, не новый регресс, вне объёма. |
| Syntax/diff/no static credentials | PASS; изменены только изолированные source/test/docs, runtime неизменен. |
| Native YDB 03C, real Gateway/bootstrap/issuer, телефон/браузер/QR/F5, live MQTT/WSS | **SKIP** по заданию. Никаких облачных запросов, ресурсов, расходов или повторной установки Chromium. Ранее живой 02D не равен живому 03C. |

**36 новых + 232 регрессии = 268 PASS**, отдельно старый R39c FAIL. Воспроизведение: `python -m pip install -r cloud/yandex/requirements-bootstrap.txt` в отдельную тестовую среду, затем `python cloud/yandex/test_bootstrap.py` и `python cloud/yandex/test_invite_sessions.py`. Остальные команды из [CLOUD-03B](CLOUD_03B_REPORT.md)/[CLOUD-03A](CLOUD_03A_REPORT.md). Тесты работали на уже установленной JWT/crypto библиотеке; SDK/LinkeDOM — только временные тестовые зависимости. Нет реальных токенов, файлов сохранений или внешних endpoints.

## Что остаётся (не production)
- Доверенный мастерский issuer/identity/provisioning, реальные роли и отдельная защищённая key storage/rotation/JWKS cache; signed bootstrap в Gateway и проверка CORS/HTTPS; profile enrollment/verification fingerprint для независимых облаков. Полный код/QR пока только Python parser, не интерфейс и не телефон.
- Защищённое восстановление после длительной потери связи/expiry game JWT, новое устройство и перенос прежнего actor/героя; сейчас refresh только до expiry, затем отказ и отдельное решение. Идемпотентная выдача issue при потере ответа отдельно; join идемпотентен.
- Native YDB компактные authority/session/receipt/projection/counter rows, atomic join/revoke/stop/unknown commit; измерить реальный RU/GBh, pre-auth abuse, обязательный финансовый контроль и физическое аварийное отключение Gateway. Локальный private stop не гарантирует hard PAYG cap. 50 ₽ ориентир, не потолок.
- **Предлагаемый следующий малый этап: native YDB compact persistence**, потому что старый JSON proof не годится для длительной игры, а новая SQLite модель уже локально проверена. Сначала source/transaction design и изолированные проверки; живые облачные ресурсы только после отдельного решения. Затем trusted provisioning и последующая UI/телефонная интеграция, без параллельной работы.

Никаких следующих задач не начинали. Один проверенный fast-forward только в develop.
