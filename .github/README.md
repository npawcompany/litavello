<!-- Generated from README.md with node scripts/github-readme.mjs -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../public/logo-dark.svg">
    <img src="../public/logo.svg" width="300" alt="Litavello">
  </picture>
</p>
<p align="center">
  <a href="https://github.com/npawcompany/litavello/actions/workflows/ci.yml"><img src="https://github.com/npawcompany/litavello/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/version-0.15.0-ED490D" alt="0.15.0">
  <img src="https://img.shields.io/badge/Nuxt-4-00835E?logo=nuxt&logoColor=white" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/Node.js-24-355A2C?logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-445269" alt="MIT"></a>
</p>

**English** · [Русский](../README.ru.md) · [Docker](../deploy/) · [API contract](../public/openapi.en.json) · [Contributing](../CONTRIBUTING.md)

[Try the demo](https://npawcompany.github.io/litavello/?lang=en) · [Roadmap](../ROADMAP.md) · [Discussions](https://github.com/npawcompany/litavello/discussions)

# A self-hosted newsroom for your company website

Litavello gives editors a private workspace to write, review and schedule stories. Your website fetches the published copy, media and SEO metadata through a server-side API and renders each article on its own domain.

| Goal | Start here |
| --- | --- |
| Understand the codebase | [Repository map and test commands](../AGENTS.md) |
| Integrate or debug a site | [Agent skill and example prompt](../.agents/skills/litavello-integration/) · [Read-only connection check](../.agents/skills/litavello-integration/SKILL.md) |
| Plan a release | Block editor, media library, editorial approvals and version history |
| Publish in multiple languages | Linked editions, hreflang and [UI language packs](../i18n/packs/) |
| Automate delivery | [Five newsroom modules](../extensions/), RSS import, UTC schedules and webhooks |
| Connect a website | [Nuxt example](../examples/nuxt/) and [Nuxt, React and Next.js SDK](../sdk/) |
| Connect an AI client | [MCP server](../mcp/) and [agent guide](../public/agents/guide.en.md) |

## Release 0.15.0

Invite staff by email, restrict access per member and issue personal automation keys. Editors can see unsaved changes, choose a language and customize social previews. The [SDK](../sdk/) includes reading time and GEO, AIO and AEO fields. See [invitation delivery](../GUIDE.md#deliver-invitations-by-email).

Configure storage, image conversion, upload limits and CDN routing from Docker. The owner can test storage, inspect backups and transfer files in **Settings → System**. See [media storage](../GUIDE.md#media-storage) before changing drivers.

Browse paginated posts, archive a story without deleting it or restore it as a draft. Automatic deletion stays off until a project administrator sets a retention period. See the [upgrade guide](../PREVIEW.md), [Helm chart](../deploy/helm/), [Next.js site](../examples/next/) and [SDK](../sdk/). The guide covers OIDC group rules, encrypted S3 backups and importing Ghost and WordPress content.

Create project accounts with a work email and a one-time invitation. Staff set their own passwords. Resetting or disabling access invalidates old sessions and personal tokens. See the [account guide](../GUIDE.md#personal-email-accounts).

Project export and backups now preserve article titles up to 400 Unicode code points, including historical revisions, and role names up to 100 UTF-16 units. Pause writes and backups while upgrading every instance and worker. Upgrade the receiving instance before transferring projects. [Recovery notes](../CHANGELOG.md).

Review the [release controls and verification steps](../PUBLISHING.md). CI scans the four container images and produces a CycloneDX inventory for each one. The release uses keyless signing with GitHub Actions.

New articles and edits use [versioned JSON](../public/document.schema.json). Fetch the published document with `?format=document` or use `?format=json` for compact website delivery. The editor imports one document and exports JSON, HTML, Markdown and text. See the [SDK examples](../sdk/README.md) for server-side credentials and rendering.

Opaque API keys remain the default. Configure OAuth client credentials, JWT trust, network rules, quotas and rotation in [Docker](../example.env). [Upgrade notes](../SECURITY.md) cover the database change and rollback.

[Images and releases](../PUBLISHING.md) · [Worker](../worker/) · [Database migrations](../server/database/) · [Prepared Compose stack](../compose.registry.yaml)

Use Node 24 and pnpm 11.25.0 for the workspace. Install the SDK from the public release tarball for a pinned integration.

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.15.0/litavello-sdk-0.15.0.tgz
```

## Run with Docker Compose

Use Node.js 24 and Docker Compose v2 with `run --build` and `up --wait`. Start a fresh installation with PostgreSQL and Redis.

```sh
git clone https://github.com/npawcompany/litavello.git
cd litavello
node deploy/init.mjs --infra
```

For SQLite, replace the last command with `node deploy/init.mjs`. Initialize only once. Leave `.deploy/projects.json` as `[]` for the first-run wizard, or supply your own projects. Review the port and credentials in `.env`. Container UID 1000 needs read access to the mounted configuration and traversal permission on `.deploy`. Keep both files out of Git.

```sh
docker compose config --quiet
node deploy/up.mjs
docker compose ps
```

Open the [newsroom](http://127.0.0.1:3000/?lang=en) and sign in with `LITA_ADMIN_LOGIN` (default `admin`) and `LITA_ADMIN` from `.env`. The launcher validates settings before building and starting the containers. Stop with `docker compose down` to retain volumes. [Compose example with log rotation](../examples/) · [Configuration reference](../deploy/).

## Fetch your first story

Create, approve and publish an article. In Services, issue a dedicated reader token for the website. Set `LITAVELLO_PROJECT` and `LITAVELLO_TOKEN` in the website backend environment. Run this Bash example on the same host.

```sh
curl --fail --silent --show-error \
  -H "Authorization: Bearer $LITAVELLO_TOKEN" \
  "http://127.0.0.1:3000/api/v2/$LITAVELLO_PROJECT/content/posts?limit=5"
```

Keep tokens server-side. Use private HTTPS for remote connections. The `content` namespace serves published data. The `manage` namespace checks permissions for each operation. The gateway accepts `UPDATE`. The SDK uses `POST` with `X-HTTP-Method-Override: UPDATE`.

## Development

Run `pnpm install --frozen-lockfile` followed by `pnpm run dev:demo` for a browser-only demo with simulated integrations. Use sample data and keep real credentials out of the demo. [Source map and tests](../scripts/) · [Integration and operations guide](../GUIDE.md) · [Security](../SECURITY.md).

## Maintainer

[Apinyan Gor](https://apinyan.pro) · [Releases](https://github.com/npawcompany/litavello/releases) · [Changelog](../CHANGELOG.md)

## License

[MIT](../LICENSE) permits commercial use and closed-source modifications. Keep the copyright and license notices in copies or substantial portions of the software. [Third-party materials](../THIRD_PARTY.md) have separate terms.

[Login and project archives](../GUIDE.md) · [Docker configuration](../DOCKER.md)

## Operating a release

Use `GET /api/ready` to check the database and the configured Redis service. Expect 200 when ready and 503 during a dependency failure. Compose also checks the gateway and the queue worker. A failed backup is reported separately in **Settings → Backups** and in the server log.

Compose keeps seven portable archives per active project by default, with a 24-hour interval. Set `LITA_BACKUP_HOURS=0` for manual copies only. Copy the private `backups` volume off-host. Restore an archive through **Import project** with a new ID, verify the articles and media, then reconnect integrations. Archives exclude users, access credentials, destinations and audit trails. For disaster recovery, keep coordinated database, media, configuration and secret snapshots separately.

To upgrade, open the target release in the existing Compose project and run `node deploy/upgrade.mjs --plan`. Preserve the deployment name, volumes, environment and overlays. After a restore rehearsal, run `node deploy/upgrade.mjs --apply` to validate, pull the pinned images and wait for health checks. The checker needs a local Docker build. Rollback requires the previous release and its matching data snapshot.

Redis response caching is opt-in via `LITA_CACHE_SECONDS=30`. Use a unique Redis prefix per deployment. Only unfiltered API v2 content reads qualify. Access is checked on each request. Use `X-Litavello-Cache` to see hit, miss or off. Deduplicate webhooks by `X-Litavello-Id` or `Idempotency-Key`. A worker crash after HTTP delivery can cause a retry.

After building the server, run `pnpm run test:config` for restart, recovery, failure and concurrent read tests. Use an isolated Redis instance with `LITA_TEST_REDIS` to exercise caching. The short loopback benchmark is a regression check. Size production resources using your own data and traffic.

---

<!-- folder-notes -->

# <img src="../public/bird.svg" width="34" alt="Litavello"> Contributing on GitHub

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

Before opening a pull request, describe what changes for editors, include a repeatable test and document any migration.

[`PULL_REQUEST_TEMPLATE.md`](PULL_REQUEST_TEMPLATE.md) · [workflows](workflows/)

## Русский

Перед отправкой изменений опишите результат для редактора, способ проверки и порядок миграции.
