# Litavello 0.15.0 · Upgrade guide

[Release](https://github.com/npawcompany/litavello/releases/tag/v0.15.0) · [Русский](PREVIEW.ru.md) · [SDK](sdk/README.md)

Freeze writes, stop workers, back up your database and media, and test recovery. Upgrade all containers together. Old workers can drop held articles from exports. To roll back, restore the snapshot and matching application. For Kubernetes see [Helm](deploy/helm/README.md).

## Moving from 0.14

Back up outstanding work. Upgrade the CMS, gateway, worker and MCP together. Invitations still work by private link. To enable automatic delivery from the console, set the four optional [mail settings](GUIDE.md#deliver-invitations-by-email) together. Test with a disposable account and check that a used link is rejected.

Review active keys before upgrading. Existing staff keys retain their previous constraints. Reissue any overly broad keys with explicit scopes, a lifetime of 1–90 days and at most 60 requests per minute. Use service accounts for site integrations. Existing custom profile IDs and saved language choices are preserved.

## Moving from 0.13

Storage is now managed by Docker. Existing projects retain their choice until you override it. Retain both locations, run the connection check in **Settings → System** and migrate in small batches. A new bucket under the same driver needs a separate key-preserving copy. See [storage settings](GUIDE.md#media-storage).

## Editorial workflow

- **Posts** offers 10, 20, 50 or 100 results per page. Changing the project, status, search, category, order or size resets the page. The server returns summaries. Opening the editor loads the full selected project. The site API has independent limits.
- **Archive post** removes the article from delivery and scheduling. The archive has no expiry. Archived and trashed slugs stay reserved. A published story or draft with a live version also requires publishing rights. The website should invalidate its caches on `post.unpublished`.
- **Move to trash** also handles management API deletion. Permanently deleting articles is disabled by default. A scoped token deleting live articles needs both `posts:delete` and `posts:publish`.
- **Restore as draft** keeps the ID, slug and history. It clears approval, the publication schedule and the live copy. Review and release again to make the article visible. The operator needs draft access, deletion and writing rights.
- **Settings → Post trash** accepts 0 (off) or 1–3650 days. Only roles with project management rights can change this. The timer starts at the later of disposal and the last change. A running, unpaused worker permanently removes expired stories and revisions, leaving an audit entry. Media and previous backups have separate lifetimes. The static demo has no cleanup worker.
- **Project archive** includes held stories and revisions. Projects with held stories or a retention policy use `litavello.project/2`. Restore them into this generation or later. Version 1 imports remain supported. Restoring starts a full new grace period. The article JSON transfer includes active stories only.

## OIDC groups

Enable the oidc provider and set LITA_OIDC_POLICY to JSON or point LITA_OIDC_POLICY_FILE to a mounted file. Set the exact issuer and HTTPS JWKS endpoint. Groups must appear in the signed ID token. The first matching rule per project wins at login. Manual assignments and suspensions remain in effect. No admin grants are allowed. Set a lifetime of 60–3600 seconds. Signing in again refreshes membership. Test both login and revocation with a staging group.

```json
{"issuer":"https://id.example.org","jwks":"https://id.example.org/keys","claim":"groups","ttl":900,"rules":[{"project":"news","group":"writers","role":"author"}]}
```

## Backup recovery

Set local frequency and retention in [example.env](example.env). To encrypt automatic copies point LITA_BACKUP_KEY_FILE to 32 random bytes encoded as Base64. Keep recovery keys separately, including after rotation. For encrypted S3 replication set LITA_BACKUP_BUCKET, LITA_BACKUP_REGION and optionally an HTTPS LITA_BACKUP_ENDPOINT. Supply AWS credentials for reads and writes. Configure object lifecycle separately. Set LITA_BACKUP_ALERT_URL_FILE to a file containing a private HTTPS webhook for failures and recovery. Manual exports remain unencrypted.

Run the drill from an installed checkout. It restores in memory without database writes. Append a new .litavello.gz output filename for a decrypted copy and import it into a separate instance. Check externally linked media separately.

If S3 fails, the newest verified local fallback is pending.litavello.gz.enc alongside the last replicated copy. A successful replication removes the fallback. Failed alerts retry in memory every minute while the process runs.

```sh
LITA_BACKUP_KEY_FILE=/run/secrets/backup-key node scripts/recover-backup.mjs news news.litavello.gz.enc
```

## Moving articles

Install Python 3 and project dependencies. Use wordpress for WXR or ghost for JSON. The first command prints a dry run. Review markup, external HTTPS media and redirect candidates. Images are not downloaded and unsupported cards may be omitted. Apply redirects on your website. After init, fill the local file with the server URL, project and a dedicated import key. Only the last command submits drafts, skipping duplicates. See the [Next.js example](examples/next/README.md) to test delivery.

```sh
node scripts/litavello.mjs migrate wordpress articles.xml --origin https://old.example.org
node scripts/litavello.mjs migrate wordpress articles.xml --origin https://old.example.org --output drafts.json
node scripts/litavello.mjs verify drafts.json
node scripts/litavello.mjs init
node --env-file=.env.litavello scripts/litavello.mjs doctor
node --env-file=.env.litavello scripts/litavello.mjs import drafts.json --apply
```
