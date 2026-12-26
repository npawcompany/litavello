# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" width="34" alt="Litavello"> Website SDK · Nuxt, React and Next.js

[Apinyan Gor](https://apinyan.pro) · [GitHub](https://github.com/npawcompany/litavello) · [MIT](LICENSE)

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.11.0/litavello-sdk-0.11.0.tgz
```

[Litavello](https://github.com/npawcompany/litavello/blob/main/README.md) · [Русский](https://github.com/npawcompany/litavello/blob/main/README.ru.md) · [Contributing](https://github.com/npawcompany/litavello/blob/main/CONTRIBUTING.md)

[Русский](README.ru.md) · [Core](index.mjs) · [Nuxt](nuxt.mjs) · [Next.js](next.mjs) · [React](react.mjs)

Install from this checkout in the consuming website. To distribute a local tarball, run `npm pack` inside the SDK directory.

```sh
npm install /absolute/path/to/litavello/sdk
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

Use `GET /api/v2/{project}/content/posts` for cards and `GET /api/v2/{project}/content/posts/launch?format=json&fields=title,content,fields` for a story. Keep the bearer token on the server. SDK `posts()` gets 10 cards without bodies. SDK `post(slug)` gets JSON. Direct single-story requests default to an object with HTML. Use `format=legacy` for the previous shape. Each site request allows up to 30 cards or 5 full stories and 1 MiB before compression. On 413 reduce limit or select fewer fields. Write body or blocks, not content. Allow 50,000 characters, 100 blocks and 256 KiB of content including custom fields. Upload media separately.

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
