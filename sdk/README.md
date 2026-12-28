# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" alt="Litavello" width="40"> Litavello SDK

Fetch published stories, versioned JSON documents, SEO cards and RSS from your self-hosted newsroom. Keep credentials on the server and render content with your own components.

[Source](https://github.com/npawcompany/litavello) · [Release](https://github.com/npawcompany/litavello/releases/tag/v0.15.0) · [Issues](https://github.com/npawcompany/litavello/issues) · [MIT](https://github.com/npawcompany/litavello/blob/v0.15.0/LICENSE) · [Apinyan Gor](https://apinyan.pro) · [Русский](https://github.com/npawcompany/litavello/blob/main/sdk/README.ru.md)

## Installation

```sh
npm install litavello-sdk@0.15.0
```

Until this version is available on npm, install the release tarball.

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.15.0/litavello-sdk-0.15.0.tgz
```

| Entry point | Purpose | Requirements |
| --- | --- | --- |
| `litavello-sdk` | Server API client | Node.js 22+ |
| `litavello-sdk/content` | JSON mapping and rendering | Framework independent |
| `litavello-sdk/nuxt` | Composables and SEO | Nuxt 4 |
| `litavello-sdk/react` | Hooks for your own proxy | React 18+ |
| `litavello-sdk/next` | Server client and metadata | Next.js 14+ |

Frameworks are optional peers. For Nuxt 4, add this option to nuxt.config.ts.

```ts
export default defineNuxtConfig({ build: { transpile: ['litavello-sdk'] } })
```

## Server-side reads

Use an HTTPS origin or HTTP on loopback. Give each site its own reader account. Keep this module outside the client bundle.

```js
import { litavello } from 'litavello-sdk'

const config = {
  url: process.env.LITAVELLO_URL,
  project: process.env.LITAVELLO_PROJECT,
  token: process.env.LITAVELLO_TOKEN
}
const api = litavello(config)
const feed = await api.posts({ page: 1, limit: 10 })
const first = feed.items[0]
if (first) console.log((await api.post(first.slug)).title)
```

## Framework adapters

| Import | How to use it |
| --- | --- |
| `litavello-sdk/nuxt` | Call `await useNews({ page: 1 })` inside setup and apply `useNewsSeo` on the detail page. See the [Nuxt routes](https://github.com/npawcompany/litavello/blob/main/examples/nuxt/). |
| `litavello-sdk/next` | Call `nextNews(config).metadata(slug, variant)` in the App Router's generateMetadata function. |
| `litavello-sdk/react` | Read `data`, `loading` and `error` from `useNews({ page: 1 })`. Supply a server route at `/api/news`. |

Proxy published media via `/api/litavello-media/{id}` or use a public CDN. To edit drafts, create a separate service with write privileges. The helper uses POST with an UPDATE override for changes. See the [API guide](https://github.com/npawcompany/litavello/blob/main/public/agents/guide.en.md) for permissions and version checks.

## Compact v2 delivery

Use `GET /api/v2/{project}/content/posts` for cards and `GET /api/v2/{project}/content/posts/launch?format=json&fields=title,content,fields` for a story. Keep the bearer token on the server. SDK `posts()` gets 10 cards without bodies. SDK `post(slug)` gets JSON. Direct single-story requests default to an object with HTML. Use `format=legacy` for the previous shape. Each site request allows up to 30 cards or 5 full stories and 1 MiB before compression. On 413 reduce limit or select fewer fields. For edits, send the native document. Keep content for display. Allow 50,000 characters, 100 blocks and 256 KiB of content including custom fields. Upload media separately.

```js
const news = litavello({
  url, project, token, pageSize: 10, cacheEntries: 8,
  content: { classes: { heading: 'news-title', quote: 'pull-quote' } }
})
const page = await news.posts({ fields: 'slug,title,cover' })
const post = await news.post('launch', { fields: 'title,content,fields' })
const html = await news.post('launch', { format: 'html', fields: 'html' })
```

The content array preserves order. Headings have level, links have href, images have src and alt text in value. A value is a string or nested nodes such as bold and link. Each custom field has type, label and value. Set content.renderers.heading(node, index) for your components and content.fields.price(field) for custom fields. In the browser use mapContent from litavello-sdk/content and escape text. Keep Nuxt SSR results serializable. The SDK cache defaults to off. Set cacheEntries to 1–32 for ETag revalidation within one client instance. Every request still requires authentication.

## JSON documents and machine accounts

Run on the server with OAuth client credentials enabled and a read-only mount for the example service. For an external JWT or a regular key use the token option with a string or an async supplier. Supply only one credential strategy per client.

```js
import { litavello, renderDocument } from 'litavello-sdk'
import { readFile } from 'node:fs/promises'
const api = litavello({
  url: 'https://cms.example.org',
  project: 'alpha',
  client: {
    service: 'cfg-site',
    secret: async () => (await readFile('/app/.rotations/website.token', 'utf8')).trim(),
    scopes: ['posts:read', 'seo:read']
  }
})
const story = await api.document('welcome')
```

Pass the serializable story to your view. Use `renderDocument(story, h, {heading: Heading, paragraph: Paragraph, bold: Bold})` in Vue or replace h with React.createElement. Map every supported mark and node to a trusted component. Components receive node and children. Unmapped wrappers pass through children. Provide components for media and blocks without text.

For an editorial client with draft access, read `await editor.editable('welcome')` to preserve project media paths. Submit the edited JSON with `await editor.saveDocument('welcome', document, {state: 2, ifVersion: versionId})`. Use the current revision ID. A 409 means reload and resolve the conflict. Editing an already published record requires publication scope. The website client above only reads published data.

## Typed server client

TypeScript can resolve the ESM declarations for the root, content, Nuxt, React and Next entry points under NodeNext or Bundler resolution.

```ts
for await (const page of cms.pages({ limit: 20, fields: 'slug,title,tags' })) {
  for (const item of page.items) console.log(item.slug)
}
```

The iterator requests one page at a time. Use up to 30 summaries or 5 full articles per request. Asking for tags explicitly keeps default summaries small. Changing the dataset during a scan can shift page boundaries. Deduplicate by ID when syncing and include it in the field selection.

Prefer HTTPS. Mount corporate CA certificates in the website container and set `NODE_EXTRA_CA_CERTS` before starting Node. If the operator explicitly accepts cleartext inside an isolated Compose network, set both `url` and `trustedHttpOrigin` to the same fixed origin such as `http://newsroom:3000`. The exception accepts one single-label service host at that port. Never derive either value from an incoming request. Credentials traverse that network in cleartext. The default HTTP policy remains loopback only.

## Server-side management

Use a separate least-privilege credential. Call `await client.manage.list({limit: 10})` for posts or `await client.manage.users.list()` for members. Never expose management methods to browsers. Set `mediaPath: '/news/media/'` to rewrite published media URLs. Implement the matching route on your site as in the [Next.js example](https://github.com/npawcompany/litavello/tree/v0.15.0/examples/next).

## Article metadata

The server returns `wordCount` and `readingMinutes` with summaries and full posts. Grant `posts:read` and `seo:read` to include social cards and filled metadata profiles in a full article. Custom projects can define their own fields. Check for missing values.

```js
const article = await client.post(slug, { format: 'json' })
const { readingMinutes, wordCount, locale } = article
const answer = article.profiles?.aeo?.answer
const facts = article.profiles?.aio?.facts
const sources = article.profiles?.geo?.sources
const card = article.seo?.cards?.telegram
```
