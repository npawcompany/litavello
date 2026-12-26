# <img src="../public/bird.svg" width="34" alt="Litavello"> Build and verification

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

Run commands from the repository root with Node.js 24 and Python 3.13. Use a clean checkout. The static demo replaces the server output, so build it last.

[`docs.mjs`](docs.mjs) · [`test.mjs`](test.mjs) · [`check-deployment.mjs`](check-deployment.mjs) · [`check-automation.mjs`](check-automation.mjs)

## Русский

Запускайте команды из корня чистой копии с Node.js 24 и Python 3.13. Собирайте демо последним, оно заменяет серверную сборку.

## Local CI · Локальная проверка

```sh
node scripts/check-docs.mjs
pnpm install --frozen-lockfile
python -m pip install -r gateway/requirements.txt
npm run build:server
npm test
npm run test:config
npm run build
```

## Source map · Структура

| Layer / Слой | Code / Код |
| --- | --- |
| Editor / Редакция | [Nuxt](../app/) · [Modules](../extensions/) · [Languages](../i18n/) |
| Domain / Правила | [Shared](../shared/) · [Encodings](../codec/) |
| Backend / Сервер | [Gateway](../gateway/) · [Nitro](../server/) · [Deploy](../deploy/) |
| Clients / Клиенты | [SDK](../sdk/) · [MCP](../mcp/) · [Examples](../examples/) |
| Reference / Справка | [OpenAPI](../public/) · [CI](../.github/workflows/) |

## Repository overview · Главная страница GitHub

After editing the root README, run `node scripts/github-readme.mjs` to refresh the GitHub overview. Edit the folder-specific notes below the marker in `.github/README.md`. The documentation check detects stale copies.

После правки корневого README выполните `node scripts/github-readme.mjs`. В файле `.github/README.md` вручную редактируйте только раздел после метки `folder-notes`. Проверка документации обнаружит расхождения.
