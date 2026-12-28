# <img src="https://raw.githubusercontent.com/npawcompany/litavello/main/public/bird.svg" width="34" alt="Litavello"> Next.js news example

From the repository root run `cd examples/next && npm install`. Set server-only `LITAVELLO_URL`, `LITAVELLO_PROJECT` and `LITAVELLO_TOKEN` with posts, SEO and media read scopes. Run `npm run dev` and open `/news`. The optional catch-all route serves the list and detail pages. The media proxy forwards only published images. Never prefix secrets with NEXT_PUBLIC_.

Запускайте пример из examples/next. Список и статьи открываются по адресу /news. Прокси изображений и ключ проекта остаются на сервере.
