# <img src="../../public/bird.svg" width="34" alt="Litavello"> Company site in Nuxt 4

[Litavello](../../README.md) · [Русский](../../README.ru.md) · [Contributing](../../CONTRIBUTING.md)

Copy these routes into an SSR application. Set the four private runtime values below. Keep the media proxy when using uploaded images.

[`nuxt.config.ts`](nuxt.config.ts) · [news](app/pages/news/) · [api](server/api/)

## Русский

Перенесите маршруты в Nuxt 4 с SSR. Задайте четыре серверных параметра ниже. Для загруженных изображений сохраните прокси медиа.

## Private runtime settings · Серверные параметры

| Variable | Purpose / Назначение |
| --- | --- |
| `NUXT_LITAVELLO_URL` | Internal HTTPS origin / Внутренний адрес без завершающего слеша |
| `NUXT_LITAVELLO_PROJECT` | Project ID / Код проекта |
| `NUXT_LITAVELLO_KEY` | Reader token / Токен чтения |
| `NUXT_LITAVELLO_SECRET` | Webhook signing secret / Секрет подписи вебхука |

When copying the pages into a separate app, install the [SDK](../../sdk/) and replace relative SDK imports with `@litavello/sdk/nuxt`. При переносе страниц установите SDK и замените относительные импорты на `@litavello/sdk/nuxt`.
