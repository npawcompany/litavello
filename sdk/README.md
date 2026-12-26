# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" width="34" alt="Litavello"> Website SDK · Nuxt, React and Next.js

[Apinyan Gor](https://apinyan.pro) · [GitHub](https://github.com/npawcompany/litavello) · [MIT](LICENSE)

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.9.0/litavello-sdk-0.9.0.tgz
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
