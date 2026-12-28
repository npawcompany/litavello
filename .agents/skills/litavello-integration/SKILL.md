---
name: litavello-integration
description: Connect a website to Litavello or debug a self-hosted CMS, API v2, SDK, media, SEO, webhook delivery or staff sign-in boundary. Use for подключение сайта, настройка Litavello, диагностика API и медиа. For writing articles use the editorial guide.
---

# Connect a website to Litavello

Start with a read-only inventory. Answer in the user's language. Resolve file links against the Litavello checkout. If working from another repository, use the [upstream source](https://github.com/npawcompany/litavello) at the installed version for comparison.

## 1. Identify the owner of the problem

- Record the repository, branch, commit and environment. In the site repo run `git grep -ilE 'litavello|/api/v2/[^/]+/content/' -- '*.ts' '*.js' '*.mjs' '*.vue' '*.tsx' '*.yaml' '*.yml' 'Dockerfile*' 'package.json'`. Inspect matching routes, lockfiles, manifests, image pins, patches and build steps. Report file names and variable names only.
- Trace **browser → website route → site's backend → private gateway → API → project**. The site owns its domain, routes, redirects, rendering and cache. The CMS owns content, editorial roles, published state and media. A domain in the CMS cannot create a website route or DNS record.
- For staff access trace the actual login flow separately. Use the newsroom and its configured [auth modes](../../../example.env). A reader token cannot sign in. Locate any custom identity bridge, ingress rewrite or image overlay in the deployment repo before assuming upstream supports it. Do not add a second editor for a feed integration.
- **Existing installation** — preserve the deployed project ID, volumes and credentials. Check deployment overrides and the provisioning revision before proposing changes. Never run initialization or an import to repair connectivity.
- **Fresh installation** — follow the [Compose quickstart](../../../README.md#run-with-docker-compose) in a clean directory. Create or import a project only when authorized. An empty list at first sign-in is expected. The browser demo has no backend.

## 2. Wire the server

Use a dedicated service account for this site and project. Check both its role and token scopes. Start with `posts:read`, adding `seo:read`, `media:read` or `rss:read` as needed. Keep the reader separate from writers and webhook signing keys. Never expose credentials in client variables, logs, query strings or test output.

| Input | [SDK](../../../sdk/) or probe below | [Nuxt example](../../../examples/nuxt/) |
| --- | --- | --- |
| Private CMS origin, no API path | LITAVELLO_URL | NUXT_LITAVELLO_URL |
| Project ID, not domain or slug | LITAVELLO_PROJECT | NUXT_LITAVELLO_PROJECT |
| Reader bearer token | LITAVELLO_TOKEN | NUXT_LITAVELLO_KEY |
| Webhook signing secret | Outside the SDK | NUXT_LITAVELLO_SECRET |

Verify the origin against trusted deployment settings. Use HTTPS. The SDK accepts HTTP on loopback by default. For isolated Compose only, see the explicit trustedHttpOrigin option in the [SDK guide](../../../sdk/README.md). Read the [upgrade guide](../../../PREVIEW.md) for the archive workflow, OIDC groups and restore drills. In a container, loopback refers to that container. Check DNS and TLS from the website backend. For a new SDK install, verify the version in the registry first or use its matching GitHub release tarball. Use the site's package manager and lockfile.

## 3. Prove access without writing

From the Litavello root with Node 24 and the three SDK environment variables provided privately, run this only against the intended instance. This probe uses the local [server client](../../../sdk/index.mjs). It prints counts and status only. For OAuth use the site's existing client instead.

```sh
node --input-type=module <<'JS'
import { litavello } from './sdk/index.mjs'
const { LITAVELLO_URL: url, LITAVELLO_PROJECT: project, LITAVELLO_TOKEN: token } = process.env
try {
  if (!url || !project || !token) throw Error()
  const origin = new URL(url)
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw Error()
  if (!/^[a-z0-9-]+$/.test(project)) throw Error()
  const api = litavello({ url, project, token })
  const ready = await fetch(new URL('/api/ready', origin), { redirect: 'error', signal: AbortSignal.timeout(5000) })
  console.log('Readiness HTTP', ready.status)
  if (!ready.ok || (await ready.json()).ready !== true) throw Error()
  const { items } = await api.posts({ format: 'summary', limit: 1 })
  if (!Array.isArray(items)) throw Error()
  console.log('Items on first page', items.length)
  if (items.length) {
    try {
      const story = await api.post(items[0].slug, { format: 'json' })
      if (!Array.isArray(story.content)) throw Error()
      console.log('Structured detail OK')
    } catch (error) {
      if (error.status !== 404) throw error
      console.warn('Feed access OK. Detail unverified (404). Check for a renamed or unpublished story and refresh the feed.')
      process.exitCode = 2
    }
  }
} catch (error) {
  console.error('Check configuration, connectivity and access', error.status ?? '')
  process.exitCode = 1
}
JS
```

Readiness checks startup and storage. Only an authenticated feed confirms project access. An empty feed leaves detail and media untested. Look for an existing published, due article. Do not create one just to make this check pass.

## 4. Render and verify

- Use `GET /api/v2/{project}/content/posts?format=summary&limit=10` for lists. Fetch `content/posts/{slug}?format=json` for the site's components. The list cap is 30 summaries or 5 full items. Explicitly request the format. The raw detail defaults to HTML and the SDK defaults to JSON.
- Use the [news routes](../../../examples/nuxt/server/api/news/) as the server boundary. Next.js can fetch in server components. React in the browser calls the site's own backend. Allowlist parameters, limit timeouts, reject redirects and keep caches separate by project and locale.
- Follow the [media proxy](../../../examples/nuxt/server/api/litavello-media/%5Bid%5D.get.ts) from `/api/litavello-media/{id}` to `/api/v2/{project}/content/media/{id}`. Verify a live image, an unknown ID, the article title, canonical URL, Open Graph image and absence of credentials in rendered HTML. Check that a known draft is absent.
- For cached sites use the [webhook example](../../../examples/nuxt/server/api/litavello-event.post.ts). Verify timestamp, raw-body signature, project and event ID before invalidating anything. Add durable deduplication and cache invalidation in the site. The example only acknowledges delivery.
- **Editing is a separate task.** Never round-trip HTML or compact `content[]` as the native document. Follow the [editorial contract](../../../public/agents/guide.en.md) for `manage`, `format=document`, draft rights and `ifVersion`. Keep management routes private.

## 5. Narrow a failure

| Observation | Next check |
| --- | --- |
| Ready fails or returns HTML | Confirm the upstream, proxy prefix, runtime logs and database readiness. Check for a static demo or login redirect. |
| 401 or 403 | Check the bearer header, project ID, expiry, service status, role, scopes and allowed networks. Never broaden permissions as a diagnostic. |
| 404 or missing media | Compare slug, publication time, project and media references on the live revision. Check the proxy path and API version. |
| 409, 413 or 422 | Reconcile the latest revision, reduce payload size or check fields and limits against [OpenAPI](../../../public/openapi.en.json). |
| 429 or stale page | Respect Retry-After. Compare the direct feed, server route and rendered page before changing cache rules. |

Report the versions, request path, evidence for each tested layer, files changed and anything still unverified. Never claim a live integration based on local fixtures.
