# Litavello 0.8.0

[GitHub](https://github.com/npawcompany/litavello) · [Issues](https://github.com/npawcompany/litavello/issues) · [Pull requests](https://github.com/npawcompany/litavello/pulls)

**English** · [Русский](README.ru.md) · [Deployment](deploy/README.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

Private Nuxt 4 newsroom with editorial review, media, SEO, automation and server-side integrations. See [README.ru.md](README.ru.md) for Russian documentation. The browser prototype uses local storage. It never connects to production integrations.

## Try it locally

    npm ci
    npm run dev:demo

Use Node 24. The demo simulates deliveries, keeps edits in the browser and uses sample metrics. The server is designed for internal deployment behind a trusted gateway.

## Release 0.8

- Manage seven trusted extensions per workspace. Additional packages ship with a new image.
- Route published stories through conditions, delays, AI summaries, JSON mapping and named HTTP POST destinations. Cron uses UTC and selects the latest live story.
- Import RSS or Atom drafts on a timer. Follow delivery failures, reviews and releases in Inbox.
- Store linked article editions and receive published hreflang links. Add English-based interface packs under i18n/packs.
- Count clicks and views from an authenticated backend and compare channels over 7, 14 or 30 days.

Read [the module configuration](deploy/README.md), [API contract](public/openapi.en.json) and [agent instructions](public/agents/guide.en.md). Each source directory has its own README.

## Docker 0.8.0

With Node 24 and Docker Compose v2 run `node deploy/init.mjs --infra` for PostgreSQL and Redis or `node deploy/init.mjs` for SQLite or external services. Set .env and .deploy/projects.json before running `node deploy/up.mjs`. The isolated check runs before the application build. A server-side check repeats at startup. Keep .env and .deploy private and readable by container UID 1000. Neither is included in the image.

The sample in deploy/projects.full.example.json shows managed roles, accounts, service tokens, webhooks, flows, types and metadata. Use an increased revision for updates. Omitted objects remain in place. To revoke a token remove its entry and add the ID to revokeTokens. Managed service tokens use svc_ followed by 64 lowercase hex digits. Use distinct keys. Configuration is applied per project. Keep one queue worker. Redis stores sessions, not queued content. Use a separate prefix per environment.

For local agents mount .deploy/extensions.json following deploy/extensions.example.json, set LITA_EXTENSIONS_FILE and LITA_LOCAL_HOSTS=ollama, and append compose.ai.yaml to COMPOSE_FILE. Use a colon on Linux or a semicolon on Windows. Downloading a model requires network access. For MCP use COMPOSE_PROFILES=mcp and the variables in example.env. For external services use the _FILE variants of keys and URLs where possible. See DOCKER.md for the full Russian reference.

## Alternative start without provisioning

Copy example.env to .env. Generate separate random LITA_ADMIN and NUXT_APP_SECRET values, each at least 32 characters. Keep credentials out of source control. Run node deploy/up.mjs and open http://127.0.0.1:3000/?lang=en behind a private company proxy. The gateway accepts UPDATE. The application and single worker share a data volume. SQLite is the default. Set DATABASE_URL to use a dedicated PostgreSQL database. Back up data and media first. Changing database connections does not migrate existing content.

For local development use Node 24, npm ci and npm run build:server. Run HOST=127.0.0.1 PORT=3001 node --env-file=.env --import ./deploy/load.mjs .output/server/index.mjs. Install Python 3.13 dependencies with python -m pip install -r gateway/requirements.txt. In a second shell run LITA_UPSTREAM=http://127.0.0.1:3001 python -m uvicorn server:app --app-dir gateway --http h11 --lifespan off --host 127.0.0.1 --port 3000. Use WSL on Windows. Run npm test after the server build with Python dependencies available. Test PostgreSQL only on an empty temporary database via LITA_TEST_PG. npm run build produces the static demo and replaces the server build.

## Languages and API

The header and login page switch between English and Russian. The browser remembers the language. Use ?lang=en or ?lang=ru. User content remains unchanged. The build creates English templates using i18n/en.json. The reference at /reference.html?lang=en has searchable groups, method and version filters, request schemas and cURL. Download /openapi.en.json or /openapi.json. OpenAPI 3.2 uses additionalOperations.UPDATE. Some tools only display standard verbs. Use the built-in reference or the bundled SDK in that case.

All edit requests now use UPDATE in both v1 and v2. When connecting directly to Nitro use POST with X-HTTP-Method-Override: UPDATE on the same URL. Both client libraries use the header for compatibility. Set Accept-Language to en for English messages. Reads use GET and creation uses POST. Use DELETE for removal. Example through the gateway

    curl -X UPDATE "$LITAVELLO_URL/api/v2/alpha/manage/posts/first" -H "Authorization: Bearer $LITAVELLO_TOKEN" -H "Content-Type: application/json" -d '{"title":"First draft","state":2,"ifVersion":"VERSION_ID"}'

Read public/agents/guide.en.md for the API workflow, payloads, editorial stages, blocks, media formats, imports and permissions. Create a dedicated reader account per website. Publish through your company domain using examples/nuxt. Keep credentials on the server. Use Services to issue or revoke keys. Tokens and services allow explicit expiry or no expiry. Use the smallest required role.

## Delivery

Configure LITA_CHANNELS in .env for each project using the example. Restart the app and worker. The Telegram bot must be able to post to the channel. VK requires the numeric group ID, a posting token and API version. Test with a private destination before enabling a rule. Rules apply to future publication and update events. Each channel has four delivery attempts. A retry may duplicate delivery. Updating an article creates a new announcement. Unpublishing does not retract external posts.

Enable RSS under Integrations. Use /api/v2/{project}/content/rss.xml on the server. Expose only authorized feeds. Add indexed=true to exclude noindex content. Serve social metadata and images from the site domain. Include card in the cache key for VK and Telegram. Other publishers can use signed webhooks with WEBHOOK_URLS. Verify signatures and deduplicate by event ID as in examples/nuxt/server/api/litavello-event.post.ts.

## File encoding in 0.6.2

Open /#encoding, Settings, My profile or JSON transfer. Download and import preferences are stored in this browser across projects. Use UTF-8 for strict JSON readers and UTF-8 with BOM for older Windows applications. A downloadable test draft can be previewed without importing it. UTF-16 LE/BE, Windows-1251/1252, KOI8-R and CP866 are also supported. JSON preserves unavailable characters as Unicode escapes. Markdown offers UTF-8 with BOM if necessary. For ambiguous inputs, inspect the preview and manually choose an encoding. The 24 MB limit applies to both the source and normalized JSON.

JSON API responses, RSS and direct OpenAPI URLs stay UTF-8. To transfer a file in a specific encoding, use GET /api/v2/{project}/manage/export?encoding=windows-1251 and POST /api/v2/{project}/manage/import?encoding=windows-1251. Send original bytes using Content-Type application/json and curl --data-binary @file.json. The same options apply to v1. Without an encoding parameter the import checks charset and BOM. Declare legacy encodings explicitly.

## Extensions in 0.7

Manage per-project switches in Extensions. Register trusted modules in extensions/registry.js with a unique ID, permission, icon and translations. Add extensions/<id>/Panel.vue accepting prop c and rebuild. Studio.vue lazy-loads the panel. Add explicit handlers to server/api/console.ts and enforce permit on the server. Runtime code upload is unsupported.

- Workflows use one trigger, conditions, delays and one action per channel, up to 32 nodes without loops. Shortest delay wins at joins. Test with a post before enabling. Saving or deleting cancels pending jobs for that rule. Disabling the module pauses workflows.
- RSS import accepts XML text, files and named sources. Up to 2 MB, 100 unique links, 50 drafts per batch. The last 10,000 imported URLs are remembered. Verify facts and publication rights.
- AI assistant uses local templates until configured. Running a connected model sends the title, up to 16,000 characters of article text and instructions. Review before manually saving.
- Calendar uses browser time. Moving drafts does not publish them. Moving scheduled releases requires publish access. Reviewed and live stories are locked.

Use the LITA_EXTENSIONS example in example.env in a private .env, replace alpha with the project ID and set feeds and/or the Chat Completions URL, model and key. Restart the server. Only HTTPS or loopback HTTP without redirects is supported. Keep secrets out of demo and client code.
