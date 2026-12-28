# Litavello · Changelog

## 0.15.0 · 2026-12-28

- Invite staff with a one-time link, generate a password and check it before activation. Configure a trusted HTTPS email gateway in Docker for optional console delivery. A failed delivery leaves a private link to copy.
- Upload a profile photo or use initials from the signed-in account. View effective permissions, restrict individual users and create scoped API tokens for personal automation.
- See unsaved edits, choose a story language or inherit the project default, open a published story on the company site and check estimated reading time.
- Inherit social cards from the article and SEO fields, override individual networks and publish GEO, AIO and AEO metadata. The SDK exposes typed profiles, wordCount and readingMinutes.
- Keep member settings editable after removing permissions from a custom role. Revoke personal automation keys when that role loses token access.
- Back up the database and media before upgrading all four containers. Review existing staff keys and update clients that issue personal tokens. See [upgrade notes](PREVIEW.md) and [инструкция на русском](PREVIEW.ru.md).

## 0.14.0 · 2026-12-28

- Manage media storage at container startup. Choose a persistent directory, S3-compatible storage, Google Cloud Storage or Azure Blob Storage. Set upload limits, optional conversion and CDN routing in Docker.
- Open Settings → System as the instance owner to test storage, inspect usage, find duplicate or unreferenced media, check backups and migrate verified batches. Source objects and existing links are retained.
- Restore project archives into the destination storage without re-encoding images. Preserve separate descriptions and references for files with identical bytes.
- Use the responsive post pager and page size selector, the Unpublish icon and vector footer links. The English and Russian interfaces share the same controls.
- Back up the database and media, then upgrade all four images together. Keep previous storage credentials and volumes mounted during migration. No automatic file deletion or transfer occurs.

## 0.13.0 · 2026-12-28

- Browse active, archived and trashed posts in server pages. Restore to draft with revision history. Retention is per project, disabled by default.
- Add responsive bilingual layouts, typed SDKs, management helpers, media routing and a Next.js example.
- Map signed OIDC groups to scoped roles. Add a private Helm installation and offline migration tools for Ghost and WordPress.
- Optionally encrypt and verify backups, replicate to S3 and notify operators of failures and recovery.
- Upgrade writers and workers together. Back up the database and media before upgrading. Older versions cannot import project format 2. Keep encryption keys separate from backups.

## 0.12.0 · 2026-12-28

- Add personal email accounts per project in single and mixed authentication modes. Existing owner, SSO and token accounts retain their login methods.
- Issue 24-hour invitations from the Users screen or the management API. The employee chooses a password at first sign-in. Deliver the link securely through your own trusted channel.
- Show activation state and invalidate old sessions and personal tokens on password reset, change or deactivation. The project archive excludes credentials and accounts.
- Update both OpenAPI references. Keep the 0.11.2 export and backup fixes. Update all instances and workers together before inviting users. Existing data needs no manual migration.

## 0.11.2 · 2026-12-28

- Fix HTTP 422 on project export and failed scheduled or manual backups when a title exceeds 60 characters. This covers published snapshots and version history as well as the current draft.
- Share the 400-code-point title limit between the editor, server, content transfer and project archive. Preserve role names up to 100 units and retain the 60-unit category limit. Titles count Unicode code points. Role and category lengths use UTF-16 code units.
- Bound auto-generated slugs after transliteration so a long Cyrillic title can be saved. Existing URLs stay unchanged.
- Keep the existing archive format. Upgrade both the exporting and receiving instances before moving long titles. No database migration or credential change is required.
- Pause writes and backup jobs during the upgrade. Replace all readers, writers and workers that share the project before resuming. Older instances can still reject titles over 60 during backup.
- After upgrading, run a fresh backup and restore a copy into an isolated project. Earlier failed attempts did not create a usable backup.

## 0.11.1 · 2026-12-28

- Sign in again as the local administrator after upgrading. The server now derives a deployment-specific session identity with scrypt. Allow approximately 128 MiB of temporary memory at first local login.
- Count decoded HTML text using a parser and verify the exact OAuth redirect origin in tests.
- Pin external actions and release tooling. Run unprivileged tests and scan the four release images before deployment.
- Update Sharp to 0.35.6, use Alpine runtime images, check native image processing and MCP startup, and block critical findings and high findings with a fix.
- Attach a CycloneDX SBOM for every image and sign image digests and the release checksum manifest with keyless Cosign.
- Require production approval, verify the source commit and isolate GitHub Packages, Docker Hub and npm publishing. Remove the npm token fallback in favor of trusted publishing.
- Add code ownership, dependency updates and documented publishing and recovery procedures. No database migration or new runtime secrets are needed for upgrades from 0.11.0.

## 0.11.0 · 2026-12-27

- Save rich text and block content as versioned JSON. Import a document independently of article metadata and export JSON, HTML, Markdown or plain text. Preserve compact API v2 delivery.
- Add optional JWT access tokens, OAuth client credentials, restricted scopes, CIDRs, quotas, key activity, expiry indicators and rotation with a transition window.
- Index credential hashes separately from project data. Optionally cache lookups in Redis by project revision. Check access before serving cached content.
- Upgrade offline. Stop the application and worker, back up the database and volumes, and set a new shared gateway secret. First startup extracts embedded credentials. Restore the snapshot for rollback.

## 0.10.0 · 2026-12-27

- Reserve queued deliveries before dispatch and merge acknowledgements with concurrent edits. Add stable idempotency headers for webhook retries.
- Add verified portable archives, retention, owner controls, dependency readiness, worker heartbeat and pinned Compose upgrade commands.
- Preserve publication timestamps and unsaved draft text. Detect stale demo tabs and provide a clipboard fallback.
- Pool gateway connections, read individual SQL sessions, offer optional Redis content caching and exercise concurrent reads and failure recovery in CI.

## 0.9.3 · 2026-12-26

- Empty installations now start with a choice of creating a project or restoring an archive. The browser demo offers one optional newsroom with four stories.
- Copy a numeric ID or a token-free API URL from a story. Unpublished material uses the management endpoint.
- Owners can move a project to trash and restore it by confirming the exact ID. Trashed projects stop serving requests and leave the worker loop. Restored queues remain paused.

## 0.9.2 · 2026-12-26

- Set the console login policy in Docker. Single login now requires the configured username. Set mixed mode before upgrading installations that use both SSO and local access.
- Export and restore a project as a new workspace using a versioned gzip archive. Account records and credentials stay on the source server.
- Added demo sign-in, a visible sign-out action and consolidated settings.

## 0.9.1 · 2026-12-26

- Site lists now return cards by default. Fetch details by slug. Use format=legacy for existing templates, with at most five complete stories per page.
- Added structured JSON, typed fields, SDK render hooks, gzip and ETag revalidation. The server loads the requested project directly.
- Added editor budgets and JSON preview, simplified navigation and refreshed the footer. Existing translations and metrics are retained.

## 0.9.0 · 2026-12-26

- Manage the Nuxt application, worker, SDK and MCP in one pnpm workspace.
- Start the worker independently of the HTTP server. Keep one active worker per database.
- Use separate API v1 and v2 entry points with shared authorization and business rules.
- Apply versioned database migrations for PostgreSQL and SQLite, with checksums and rollback on failure.
- Distribute versioned OCI images, an installable JavaScript SDK and release checksums.

**Upgrade from 0.8** · Back up data and media. Stop the old worker, review image names in .env and keep the same Compose project, database, secrets and volumes. Run the new stack. Verify article reads and queue delivery before allowing writes. See [Docker](DOCKER.md).

**Обновление с 0.8** · Сохраните резервную копию базы и медиа. Остановите старый обработчик, проверьте имена образов и сохраните имя проекта Compose, базу, ключи и тома. После запуска проверьте выдачу статей и очередь до возобновления записи.

[Apinyan Gor](https://apinyan.pro) · [MIT](LICENSE)
