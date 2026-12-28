# <img src="public/bird.svg" width="34" alt="Litavello"> Integration and operations

[Litavello](README.md) · [Docker](deploy/) · [API](public/agents/)

## Start a private instance

For a new installation, follow the [Compose quickstart](README.md#run-with-docker-compose). Run `node deploy/init.mjs` once for SQLite or add `--infra` to include PostgreSQL and Redis. The initializer creates `.deploy/projects.json` and a private `.env` with independent values for `LITA_ADMIN`, `NUXT_APP_SECRET` and `LITA_GATEWAY_SECRET`. Keep both files out of Git. Keep the gateway behind a private HTTPS proxy and use a single worker. Back up data and media before changing storage. Switching database URLs does not migrate data.

For an existing instance, check the [site integration](.agents/skills/litavello-integration/SKILL.md) before changing deployment settings. For source development use the [test setup](CONTRIBUTING.md) and [repository map](AGENTS.md). The static demo has no live API.

**Interrupted first run.** The initializer refuses to overwrite either file. If only `.deploy/projects.json` exists, first confirm this is a new installation, the file was created by this attempt and contains exactly `[]`. Move that empty file to a private backup outside the checkout, fix the write or disk space issue and rerun the original command once. If either file contains existing configuration or its origin is uncertain, keep it intact and recover the missing file from the deployment backup or secret store. Never regenerate credentials for an existing instance.

## Local server without Docker

Use a fresh checkout, the [development dependencies](CONTRIBUTING.md) and the default SQLite configuration. In a POSIX shell or WSL run

```sh
node deploy/init.mjs
pnpm run config:check
pnpm run build:server
HOST=127.0.0.1 PORT=3001 node --env-file=.env --import ./deploy/load.mjs .output/server/index.mjs
```

Check `http://127.0.0.1:3001/api/ready`. This starts Nitro only. Use the SDK method override for edits. Use Compose to include the gateway and worker.

The server SDK requires HTTPS for Docker and Kubernetes service names. Only loopback hosts support HTTP in the SDK. Direct server routes in the Nuxt example use a separate HTTP client.

## Languages and API

The header and login page switch between English and Russian. The browser remembers the language. Use ?lang=en or ?lang=ru. User content remains unchanged. The build creates English templates using i18n/en.json. The reference at /reference.html?lang=en has searchable groups, method and version filters, request schemas and cURL. Download /openapi.en.json or /openapi.json. OpenAPI 3.2 uses additionalOperations.UPDATE. Some tools only display standard verbs. Use the built-in reference or the bundled SDK in that case.

All edit requests now use UPDATE in both v1 and v2. When connecting directly to Nitro use POST with X-HTTP-Method-Override: UPDATE on the same URL. Both client libraries use the header for compatibility. Set Accept-Language to en for English messages. Reads use GET and creation uses POST. Use DELETE for removal. Example through the gateway

    curl -X UPDATE "$LITAVELLO_URL/api/v2/alpha/manage/posts/first" -H "Authorization: Bearer $LITAVELLO_TOKEN" -H "Content-Type: application/json" -d '{"title":"First draft","state":2,"ifVersion":"VERSION_ID"}'

Read public/agents/guide.en.md for the API workflow, payloads, editorial stages, blocks, media formats, imports and permissions. Create a dedicated reader account per website. Publish through your company domain using examples/nuxt. Keep credentials on the server. Use Services to issue or revoke keys. Tokens and services allow explicit expiry or no expiry. Use the smallest required role.

## Delivery

Configure LITA_CHANNELS in .env for each project using the example. Restart the app and worker. The Telegram bot must be able to post to the channel. VK requires the numeric group ID, a posting token and API version. Test with a private destination before enabling a rule. Rules apply to future publication and update events. Each channel has four delivery attempts. A retry may duplicate delivery. Updating an article creates a new announcement. Unpublishing does not retract external posts.

Enable RSS under Integrations. Use /api/v2/{project}/content/rss.xml on the server. Expose only authorized feeds. Add indexed=true to exclude noindex content. Serve social metadata and images from the site domain. Include card in the cache key for VK and Telegram. Other publishers can use signed webhooks with WEBHOOK_URLS. Verify signatures and deduplicate by event ID as in examples/nuxt/server/api/litavello-event.post.ts.

## File encoding

Open /#encoding, Settings, My profile or JSON transfer. Download and import preferences are stored in this browser across projects. Use UTF-8 for strict JSON readers and UTF-8 with BOM for older Windows applications. A downloadable test draft can be previewed without importing it. UTF-16 LE/BE, Windows-1251/1252, KOI8-R and CP866 are also supported. JSON preserves unavailable characters as Unicode escapes. Markdown offers UTF-8 with BOM if necessary. For ambiguous inputs, inspect the preview and manually choose an encoding. The 24 MB limit applies to both the source and normalized JSON.

JSON API responses, RSS and direct OpenAPI URLs stay UTF-8. To transfer a file in a specific encoding, use GET /api/v2/{project}/manage/export?encoding=windows-1251 and POST /api/v2/{project}/manage/import?encoding=windows-1251. Send original bytes using Content-Type application/json and curl --data-binary @file.json. The same options apply to v1. Without an encoding parameter the import checks charset and BOM. Declare legacy encodings explicitly.

## Extension development

Manage per-project switches in Extensions. Register trusted modules in extensions/registry.js with a unique ID, permission, icon and translations. Add extensions/<id>/Panel.vue accepting prop c and rebuild. Studio.vue lazy-loads the panel. Add explicit handlers to server/api/console.ts and enforce permit on the server. Runtime code upload is unsupported.

- Workflows use one trigger, conditions, delays and one action per channel, up to 32 nodes without loops. Shortest delay wins at joins. Test with a post before enabling. Saving or deleting cancels pending jobs for that rule. Disabling the module pauses workflows.
- RSS import accepts XML text, files and named sources. Up to 2 MB, 100 unique links, 50 drafts per batch. The last 10,000 imported URLs are remembered. Verify facts and publication rights.
- AI assistant uses local templates until configured. Running a connected model sends the title, up to 16,000 characters of article text and instructions. Review before manually saving.
- Calendar uses browser time. Moving drafts does not publish them. Moving scheduled releases requires publish access. Reviewed and live stories are locked.

Use the LITA_EXTENSIONS example in example.env in a private .env, replace alpha with the project ID and set feeds and/or the Chat Completions URL, model and key. Restart the server. Only HTTPS or loopback HTTP without redirects is supported. Keep secrets out of demo and client code.

## Sign in and move a project

Set LITA_AUTH_MODE before launching Compose. The default single mode requires LITA_ADMIN_LOGIN (default admin) and LITA_ADMIN or LITA_ADMIN_FILE with a password of at least 32 characters. For providers mode set LITA_PROVIDERS, the corresponding NUXT_OAUTH settings, LITA_ROOT_PROVIDER and the owner's exact stable LITA_ROOT_SUB. Use mixed for both login methods. Only mixed allows optional LITA_PAT_LOGIN=on. Personal token sign-in defaults to off. Recreate containers after changes. Service tokens remain API-only.

### Personal email accounts

In `single` or `mixed` mode, open **Settings → Users → Add**. Select **Email and password**, then enter the employee's name, work email and role. Only staff with the `users` permission can do this. Protected roles require an administrator. The installation owner's login stays separate.

By default, copy the one-time link and deliver it privately to the employee. Open it within 24 hours and choose a different password of 15 to 128 characters. Use the email address to sign in again. Include the project ID if the address belongs to multiple projects. Accounts and passwords are project-specific.

**Invite again** replaces a lost or expired invitation. For an activated account use **Reset password**. Resetting, changing the password in **My profile**, or disabling an account revokes its sessions and personal tokens. Reactivation issues a new invitation. A project archive excludes credentials and accounts. Treat database backups as sensitive.

For integrations use `POST /api/v2/{project}/manage/users` with `provider: "email"`, `email`, `name` and `role`. Omit `sub`. Provide an optional `temporaryPassword` or let Litavello generate it. For a reset use `UPDATE /api/v2/{project}/manage/users/{id}` with `resetPassword: true`. The issuance response contains `temporaryPassword` and `expiresAt` in Unix milliseconds. Never log the response or store the invitation. A scoped bearer needs `users:write` and the role must permit the operation.

The user list and detail endpoints return `loginStatus` for email accounts. Values are `invited`, `active`, `expired`, `reset_required` and `disabled`. Refresh the list to check whether the employee completed activation.

### Move a project

As the instance owner, open Settings → Project archive → Download archive. On the destination choose Import project, review the domain, new ID and counts, then Restore as new project. Import always creates a separate project. The .litavello.gz file holds UTF-8 JSON litavello.project/1. Limits are 24 MB compressed and 64 MB unpacked. Demo storage is also limited by the browser.

Stories, drafts, schedules, history, SEO, profiles, categories, types, unassigned roles, modules, rules, workflows and library files travel together. External media stays linked. Restored files use the destination storage driver and retain their exact bytes. Accounts, bylines, review comments, sessions, webhook destinations, credentials, queues and logs stay behind. Reapprove drafts and reconnect webhooks and workflows before enabling them. The destination controls authentication and infrastructure. Gzip provides no encryption. Review text, custom fields, templates and uploaded files for manually embedded personal data before sharing.

## First launch and project removal

Sign in as the instance owner to create a project or import its archive. The setup command writes an empty project list. Existing projects and explicit deployment configuration take precedence. The private browser demo uses demo / demo and offers one optional sample with two published posts, one scheduled story and one draft. It has no live API.

Posts and saved stories have ID and API buttons. The first copies the numeric identifier. The second copies an absolute JSON URL without credentials. Published posts use content/posts/{slug}. Drafts and scheduled versions use manage/posts/{slug} with status=all and require draft access. Send Authorization on your server.

Only the instance owner can remove or restore projects. Open Settings → Project trash. Back up the archive first, then enter the exact ID. The ID remains reserved. No automatic purge runs. Files, database records and credentials stay in storage. New API reads and worker jobs stop, though already dispatched requests cannot be recalled. Restore from Settings or the welcome screen. Existing access returns, including valid tokens. Review scheduled stories and resume the queue only when ready.

## Media storage

Configure the server at container startup. Copy the relevant keys from [example.env](example.env) into your private deployment settings. A single image can run with different settings. Validate the configuration with `docker compose --profile tools run --rm --build check` and recreate the application and worker with the same environment and mounts.

| LITA_STORAGE_DRIVER | Required settings |
| --- | --- |
| local | Default for new projects. Mount a persistent volume at `MEDIA_DIR` (Compose uses `/app/.data/media`). A host-mounted NFS share works as a directory with exclusive file creation. |
| s3 | Private `S3_BUCKET`, `AWS_REGION`, workload role or mounted `AWS_ACCESS_KEY_ID_FILE` and `AWS_SECRET_ACCESS_KEY_FILE`. Set `S3_ENDPOINT` for compatible services such as MinIO, R2 and Yandex Object Storage. Verify path-style access and conditional writes with your provider. |
| gcs | `LITA_GCS_BUCKET`, `LITA_GCS_TOKEN_FILE` with a Google OAuth access token. |
| azure | `LITA_AZURE_ACCOUNT`, `LITA_AZURE_CONTAINER`, `LITA_AZURE_TOKEN_FILE` with a Microsoft Entra access token for Azure Storage. |

Grant access to read and create project objects and remove temporary objects. Mount secrets read-only and exclude them from images and Git. Supply bare access tokens for Google and Azure through an external refresher. Litavello rereads those files on each request. Never paste service account JSON or passwords into System.

The global driver takes precedence over the Docker project preset in `LITA_PROJECTS`. When neither specifies a driver, existing installations retain their previous selection. Archive imports use the destination driver. Keep both stores accessible while migrating. One location is supported per driver. Changing a bucket name or volume under the same driver requires a separate copy preserving object keys.

- `LITA_MEDIA_MAX_SIZE_MB` accepts 1–20 decimal MB per upload. Default 1. Use multipart for large images. Requests and compressed project archives remain limited to 24 MB, expanded archives to 64 MB and JSON transfer to 12 MB of media. Check the reverse proxy limit.
- `LITA_MEDIA_AUTO_OPTIMIZE=true` processes new still images with `LITA_MEDIA_FORMAT` (webp, jpeg or png) and `LITA_MEDIA_QUALITY` (1–100, default 85). Disabled by default. Keep original sources separately if needed. Archive restores preserve original bytes.
- Optional `LITA_MEDIA_CDN_URL` is an HTTPS base for published v2 media URLs. Route `/api/litavello-media/{id}` through the website's publication-aware proxy. Only the site backend holds the token. Configure cache invalidation on unpublish and isolate each site's routes. The CMS does not provision a CDN.

Open **Settings → System** as the instance owner. The file total is the sum of tracked project files. It excludes retained source copies and external links. Run the write/read/delete test and scan for duplicate or unreferenced files. Review results manually, including possible external uses. Reports show the first 50 matches per group.

Before migrating, export a backup, set the target driver in Docker and test the connection. Confirm each batch of up to five files. Litavello verifies both checksums before committing project metadata. Original objects remain available and links stay stable. Refresh after a conflict and inspect the published site before retiring the old store. Backups and the API access log are also in System.

### Deliver invitations by email

To enable automatic email for console invitations and resets, set all four variables from the invitation section of `example.env` and recreate the containers. Use the HTTPS origin of the newsroom for `LITA_INVITE_ORIGIN`. The trusted email gateway at `LITA_INVITE_MAIL_URL` must accept an HTTPS POST with a bearer token and a JSON object containing `from`, `to` (an array of addresses), `subject` and `text`. Use `LITA_INVITE_MAIL_FROM` for the sender and mount `LITA_SECRET_INVITE_MAIL_FILE` in every container that reads this configuration. Disable request body logging and link tracking at the gateway. A 2xx response confirms acceptance only. If the request fails or times out after five seconds, copy the same link from the console. The management API still returns credentials to the calling integration for its own delivery.

### Personal access and articles

- In **Users**, an administrator can remove permissions from a member's role for that person only. The API accepts `denied` as an array of permission names. Use **My profile** to view effective permissions, upload a photo and issue scoped API tokens. Staff need the `tokens` permission. Each account can have up to five active scoped keys with a lifetime of 1–90 days and a maximum of 60 requests per minute per key. Draft edits require `posts:write` and `drafts:read`. Personal automation tokens cannot publish or administer the project.
- In **Settings**, switch the language selector on or off. Articles without an explicit language inherit the first project language. The site link uses the saved slug, domain and publication path. Your company site must serve that route.
- Social cards inherit the article and SEO fields until overridden. Restore automatic values separately for each network. Filled GEO, AIO and AEO fields are metadata for your integration. Decide how to display them on your site.
- Request `GET /api/v2/{project}/content/posts/{slug}?format=json` with `posts:read` and `seo:read`. The SDK exposes `(await cms.post(slug)).profiles?.aeo?.answer`, `profiles.aio.facts`, `profiles.geo.sources` and `seo.cards`. Check for absent fields before rendering. Summary and detail responses include `wordCount` and `readingMinutes` estimated at 200 words per minute, rounded up. Empty content takes zero minutes.
