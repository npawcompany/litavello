<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-dark.svg">
    <img src="public/logo.svg" width="300" alt="Litavello">
  </picture>
</p>
<p align="center">
  <a href="https://github.com/npawcompany/litavello/actions/workflows/ci.yml"><img src="https://github.com/npawcompany/litavello/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/version-0.11.2-ED490D" alt="0.11.2">
  <img src="https://img.shields.io/badge/Nuxt-4-00835E?logo=nuxt&logoColor=white" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/Node.js-24-355A2C?logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-445269" alt="MIT"></a>
</p>

[English](README.md) · **Русский** · [Docker](DOCKER.md) · [API](public/openapi.json) · [Участие](CONTRIBUTING.md)

# Редакция новостей для сайта компании

Litavello работает внутри вашей инфраструктуры. Автор готовит материал, редактор согласует его и выбирает дату выпуска. Ваш сайт получает опубликованный текст, изображения и SEO через серверный API и формирует страницу на своём домене.

| Задача | С чего начать |
| --- | --- |
| Разобраться в исходниках | [Карта проекта и команды проверок](AGENTS.md) |
| Настроить сайт или найти ошибку | [Инструкция для агента и пример запроса](.agents/skills/litavello-integration/) · [Проверка подключения без записи](.agents/skills/litavello-integration/SKILL.md) |
| Подготовить выпуск | Блочный редактор, медиатека, согласования и история версий |
| Вести несколько языков | Связанные версии статей, hreflang и [переводы интерфейса](i18n/packs/) |
| Автоматизировать публикацию | [Пять модулей редакции](extensions/), импорт RSS, расписание UTC и вебхуки |
| Подключить сайт | [Пример Nuxt](examples/nuxt/) и [SDK для Nuxt, React и Next.js](sdk/README.ru.md) |
| Подключить ИИ | [MCP](mcp/README.ru.md) и [инструкции для агента](public/agents/guide.md) |

## Релиз 0.11.2

Экспорт и резервные копии теперь сохраняют заголовки до 400 кодовых точек Unicode во всех версиях статьи и названия ролей до 100 единиц UTF-16. На время обновления остановите запись и резервное копирование. Обновите все экземпляры и обработчики, включая принимающую сторону. Повторите резервное копирование и проверьте восстановление в отдельном проекте.

Перед установкой проверьте [подписи образов и контрольные суммы](PUBLISHING.md). Для каждого из четырёх контейнеров предусмотрены проверка Trivy и список компонентов CycloneDX.

Новые статьи и изменения сохраняются в [версионированном JSON](public/document.schema.json). Для сайта доступны полный документ через `?format=document` и компактная выдача через `?format=json`. В редакторе можно импортировать документ и выгрузить JSON, HTML, Markdown или текст. См. [примеры SDK](sdk/README.ru.md).

По умолчанию действуют обычные API-ключи. OAuth для сервисов, доверенные источники JWT, подсети, лимиты и ротация задаются [через Docker](DOCKER.md). Перед обновлением сохраните снимок БД и томов.

[Публикация](PUBLISHING.md) · [Обработчик очереди](worker/) · [Миграции](server/database/) · [Compose для готовых образов](compose.registry.yaml)

Для монорепозитория нужны Node 24 и pnpm 11.25.0. SDK можно установить из архива конкретного выпуска.

```sh
npm install https://github.com/npawcompany/litavello/releases/download/v0.11.2/litavello-sdk-0.11.2.tgz
```

## Запуск через Docker Compose

Нужны Node.js 24 и Docker Compose v2 с поддержкой `run --build` и `up --wait`. Для новой установки с PostgreSQL и Redis выполните команды из терминала.

```sh
git clone https://github.com/npawcompany/litavello.git
cd litavello
node deploy/init.mjs --infra
```

Для SQLite выполните `node deploy/init.mjs` без флага вместо последней команды. Инициализацию выполняют один раз. Для приветственного экрана оставьте `[]` в `.deploy/projects.json` или заранее задайте собственные проекты. Проверьте порт и параметры доступа в `.env`. Пользователю контейнера с UID 1000 нужен доступ на чтение каталога `.deploy` и его файлов. Храните оба файла вне Git.

```sh
docker compose config --quiet
node deploy/up.mjs
docker compose ps
```

Откройте [панель](http://127.0.0.1:3000/?lang=ru) и войдите с логином `LITA_ADMIN_LOGIN` (по умолчанию `admin`) и паролем `LITA_ADMIN` из `.env`. Скрипт проверяет настройки до сборки, затем запускает контейнеры. Остановка с сохранением томов — `docker compose down`. [Пример Compose с ротацией журналов](examples/) · [Все параметры](DOCKER.md).

## Первая статья на сайте

Создайте статью, согласуйте и опубликуйте её. В разделе сервисов выпустите отдельный токен с правами чтения. Следующий запрос выполняется на сервере сайта в Bash. Задайте `LITAVELLO_PROJECT` и `LITAVELLO_TOKEN` в окружении процесса.

```sh
curl --fail --silent --show-error \
  -H "Authorization: Bearer $LITAVELLO_TOKEN" \
  "http://127.0.0.1:3000/api/v2/$LITAVELLO_PROJECT/content/posts?limit=5"
```

Передавайте токен только с сервера. Для удалённого доступа используйте внутренний HTTPS. Ветка `content` отдаёт опубликованные данные, а `manage` проверяет права на операции. Шлюз принимает `UPDATE`. SDK передаёт его через `POST` с заголовком `X-HTTP-Method-Override: UPDATE`.

## Разработка

Для демо выполните `pnpm install --frozen-lockfile`, затем `pnpm run dev:demo`. Данные остаются в браузере, интеграции имитируются. Не вводите настоящие ключи. [Структура и тесты](scripts/) · [Руководство по интеграции и переходу со старых версий](GUIDE.ru.md) · [Безопасность](SECURITY.md).

## Автор проекта

[Apinyan Gor](https://apinyan.pro) · [Релизы](https://github.com/npawcompany/litavello/releases) · [История изменений](CHANGELOG.md)

## Лицензия

[MIT](LICENSE) разрешает коммерческое использование и закрытые модификации. Сохраняйте уведомление об авторских правах и текст лицензии в копиях и существенных частях программы. Для [сторонних материалов](THIRD_PARTY.md) действуют отдельные условия.

[Вход и перенос проекта](GUIDE.ru.md) · [Настройки Docker](DOCKER.md)

## Эксплуатация

Проверка `GET /api/ready` возвращает 200 при доступной базе и подключённом Redis, 503 при сбое. Если Redis не настроен, проверяется только база. Docker Compose отдельно проверяет шлюз и обработчик очереди.

Владелец видит состояние копирования в разделе **Настройки → Резервные копии**. По умолчанию Compose сохраняет семь архивов каждого активного проекта с интервалом 24 часа. В архив входят статьи, медиа и переносимые настройки. Пользователи, ключи, адреса вебхуков и аудит исключены. Отдельно сохраняйте снимки базы, файлов, конфигурации и секретов вне сервера.

Перед обновлением выполните `node deploy/upgrade.mjs --plan` из каталога целевой версии. Порядок проверки, восстановления и отката описан в [инструкции Docker](DOCKER.md). После серверной сборки команда `pnpm run test:config` проверяет восстановление, сбои и одновременное чтение. Для теста кеширования задайте `LITA_TEST_REDIS` с адресом изолированного Redis.
