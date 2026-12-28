# Litavello 0.12 development preview

[Stable release](https://github.com/npawcompany/litavello/releases/tag/v0.11.2) · [Русский](PREVIEW.ru.md) · [SDK preview](sdk/README.md#012-development-preview)

Build this branch in an isolated environment with a copy of the data. The version labels remain at the last stable release until the release cut. Keep the server and worker on the same revision. A mixed deployment can lose archived data from exports and expose unfiltered storage fields to staff consoles. Before upgrading, stop writes and workers, take a database and media backup and verify restoration. Roll back by restoring that snapshot together with its matching application.

## Editorial workflow

- **Posts** offers 10, 20, 50 or 100 results per page. Changing the project, status, search, category, order or size resets the page. Pagination limits rendered rows in the staff console. The authenticated project load still includes active stories. Site API limits remain independent.
- **Archive post** removes the article from delivery and scheduling. The archive has no expiry. Archived and trashed slugs stay reserved. A published story or draft with a live version also requires publishing rights. The website should invalidate its caches on `post.unpublished`.
- **Move to trash** also handles management API deletion. Permanently deleting articles is disabled by default. A scoped token deleting live articles needs both `posts:delete` and `posts:publish`.
- **Restore as draft** keeps the ID, slug and history. It clears approval, the publication schedule and the live copy. Review and release again to make the article visible. The operator needs draft access, deletion and writing rights.
- **Settings → Post trash** accepts 0 (off) or 1–3650 days. Only roles with project management rights can change this. The timer starts at the later of disposal and the last change. A running, unpaused worker permanently removes expired stories and revisions, leaving an audit entry. Media and previous backups have separate lifetimes. The static demo has no cleanup worker.
- **Project archive** includes held stories and revisions. Projects with held stories or a retention policy use `litavello.project/2`. Restore them into this generation or later. Version 1 imports remain supported. Restoring starts a full new grace period. The article JSON transfer includes active stories only.

## Verification and remaining work

Run the [server checks](AGENTS.md) first. Install Python Playwright and Chromium in a test environment, then run `python scripts/check-newsroom.py`. Set `CHROMIUM_PATH` for an existing executable. The script starts its own temporary instance. Run `bash scripts/check-sdk-types.sh` with TypeScript 7 after installing dependencies. Generate the static demo last.

Before release, verify retention with PostgreSQL, Redis and multiple workers, test rollback from a snapshot and check assistive navigation. Follow-up work includes server pagination for the console, local staff invitations, OIDC group mapping and SSO provisioning, Helm deployment, management SDK and Next examples, media routing, migration tools for Ghost and WordPress, encrypted off-site backups, restore drills and failure alerts. These are tracked separately from the implemented preview.
