# <img src="../public/bird.svg" width="34" alt="Litavello"> Docker deployment

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

[Compose example](../examples/) · [Minimal project](projects.example.json) · [Full project](projects.full.example.json) · [Русское руководство](../DOCKER.md)

Use Node.js 24 and Docker Compose v2 from the source root.

1. Run `node deploy/init.mjs` for SQLite or an external database. Use `node deploy/init.mjs --infra` to add local PostgreSQL and Redis.
2. Edit .env. Leave .deploy/projects.json as [] for interactive setup or add managed projects before deployment. Keep the project ID stable. The container user with UID 1000 must be able to read the mounted files. Credentials stay outside the image.
3. Copy extensions.example.json to .deploy/extensions.json and set LITA_EXTENSIONS_FILE=.deploy/extensions.json if required. Customize addresses, disable unused services and use LITA_LOCAL_HOSTS=ollama only for your own local host.
4. Run `node deploy/up.mjs`. The command validates Compose and runs an offline checker before building Nuxt and starting the services. Visit http://127.0.0.1:3000 and log in with LITA_ADMIN_LOGIN and LITA_ADMIN. The demo build is separate.
5. Increase revision before applying managed changes. A repeated revision preserves panel edits. Removing an entry does not delete it. Use revokeTokens for explicit revocation. Back up data before upgrading.

## Project configuration

Start with projects.example.json. The full example requires OAuth, S3, webhooks, service secrets and channel credentials. The module list controls enabled features. The installed list controls available packages. Both take IDs from extensions/registry.js. Package versions belong to the image. Install and update actions activate bundled versions and never execute remote code.

| Setting | Meaning |
| --- | --- |
| suite.languages | Allowed article languages. First is the fallback for legacy posts |
| suite.marketplace | Enable administrator install, remove and update controls |
| suite.monitor | Feed polling rules. Use a feed alias defined in extensions.json and an existing category |
| suite.notices | Inbox types review, failure, scheduled, release and rss |
| suite.channels | Analytics labels accepted by the event endpoint |
| suite.retention | Calendar days of daily counters retained on write |
| flows | Simple rules or node graphs. Use workflow.example.json as an array entry |
| NUXT_PUBLIC_DEFAULT_LANGUAGE | Default UI language, en |
| NUXT_PUBLIC_LANGUAGES | Star for all bundled languages or a comma-separated list. English remains the fallback |
| NUXT_PUBLIC_REPOSITORY | HTTPS repository link shown in the footer after publication |

Example for suite.monitor, with a five-minute minimum interval and at most 50 drafts per poll.

```json
[{"source":"News","category":"News","minutes":30,"limit":10}]
```

Use one worker. The worker imports drafts and skips previously seen links. Pausing the queue also pauses scheduled work. Cron expressions have five UTC fields and use the latest live article. Missed intervals are not replayed. JSON nodes replace variables in string values. Use message for social delivery. An AI step produces ai from the published article. HTTP nodes POST to an allowlisted destination with an event ID for deduplication. Providers must support the Chat Completions JSON format. Configure server credentials in the mounted file. GigaChat needs a valid access token and trusted TLS chain, with token renewal managed outside Litavello. Yandex uses Api-Key. Use a compatible proxy if the provider requires a different protocol. Credentials are never returned in the list of agents.

## Analytics

Send events from a trusted website backend using POST /api/v2/{project}/manage/analytics with a service granted read and metrics. Sample payload:

```json
{"slug":"release","event":"view","channel":"website"}
```

Use click for a click-through. GET on the same route requires audit access. Events are counts rather than unique visitors. Batch or rate-limit outside the CMS for large deployments. For content requests use locale=en or locale=ru. Link editions with translationGroup set to the source ID as a string. Only published, indexable stories appear in seo.hreflang.

## Русский

Подробная настройка и ограничения описаны в [DOCKER.md](../DOCKER.md). Сначала подготовьте .env и .deploy/projects.json, затем выполните `node deploy/up.mjs`. Секреты провайдеров храните на сервере.
