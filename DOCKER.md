# Litavello 0.9.1 · подготовка к развёртыванию

Серверная сборка одна для всех компаний. До сборки задайте настройки, проверьте их и затем запустите контейнеры. Файлы .env и .deploy не входят в образ. Один и тот же образ можно переносить между стендами с разными ключами. Статическое демо не читает серверные параметры.

## Первый запуск в Windows PowerShell или Linux

Нужны Docker Engine с Compose v2, поддерживающим run --build и up --wait, и Node.js 24 для команд подготовки. Локальная установка npm-пакетов для Docker не нужна.

1. Из корня распакованного архива выполните одну из команд.

| Режим | Команда |
| --- | --- |
| SQLite или своя инфраструктура | `node deploy/init.mjs` |
| Поднять PostgreSQL и Redis в Compose | `node deploy/init.mjs --infra` |

2. В .env задайте параметры сервера. В .deploy/projects.json замените alpha, Newsroom и news.example.org. Заполните массив проектов, каждый со своим id. В Linux обеспечьте пользователю контейнера UID 1000 доступ на чтение каталога .deploy и его файлов, например адресным ACL. Не открывайте каталог всем пользователям. Скрипт создаёт отдельные случайные секреты, не печатает и не заменяет существующие файлы.
3. Выполните `node deploy/up.mjs`. Команда проверяет Compose, собирает отдельный проверочный контейнер без сборки Nuxt, проверяет настройки без сети, затем собирает сервер и запускает службы. При ошибке проверок сборка приложения не начинается. Первый запуск может занять время. Ошибка запуска не откатывает базу.
4. Откройте http://127.0.0.1:3000 и войдите по LITA_ADMIN. Состояние служб показывает `docker compose ps`. Для просмотра ошибок выполните `docker compose logs --tail=80 litavello worker`. Используйте внутренний HTTPS-прокси. Для остановки с сохранением томов выполните `docker compose down`.

Без Node на хосте скопируйте example.env в .env, создайте .deploy/projects.json по deploy/projects.example.json, включите LITA_PROJECTS_FILE и задайте разные случайные LITA_ADMIN и NUXT_APP_SECRET длиной от 32 символов. Вручную выполните по очереди, переходя к следующей команде только после успеха предыдущей.

```sh
docker compose config --quiet
docker compose run --rm --no-deps --build check
docker compose build
docker compose up -d --no-build --wait
```

Для существующего проекта сохраните прежние .env, имя Compose-проекта и тома. Сначала сделайте резервные копии БД и медиа. Без LITA_PROJECTS и LITA_PROJECTS_FILE сервер не меняет ранее созданные проекты. Выбор другой БД не переносит данные.

## Общие параметры

| Группа | Переменные и назначение |
| --- | --- |
| Образ и порт | LITA_IMAGE, LITA_BIND, LITA_PORT. По умолчанию доступ только с локального хоста |
| Суперпользователь | LITA_ADMIN задаёт пароль владельца всех проектов. LITA_ADMIN_NAME и LITA_ADMIN_EMAIL задают профиль. Основной вход по паролю, email не является логином |
| Авторизация | NUXT_APP_SECRET, LITA_LOGIN_ATTEMPTS за минуту на IP процесса, LITA_SESSION_TTL в секундах. Смена секрета сбрасывает cookies |
| База данных | Пустой DATABASE_URL означает SQLite на томе data. Для PostgreSQL задайте postgres://user:password@host:5432/db и LITA_DB_POOL на процесс. База должна разрешать создание таблиц |
| Redis | REDIS_URL с redis:// или rediss:// и отдельный LITA_REDIS_PREFIX для каждого стенда. Общие сессии, TTL и отзыв. Без Redis сессии в БД. При смене хранилища завершите старые сеансы. При недоступном настроенном Redis вход закрыт |
| Очередь | LITA_QUEUE_WORKER=on/off, LITA_WORKER_MS в миллисекундах. Очередь и журнал остаются в основной БД. Оставьте одну реплику worker |
| API | LITA_API_V1, LITA_API_V2, LITA_API_WRITE принимают on/off. Выключение v1 затронет встроенные ссылки на медиа. Запрет записи действует на внешние API, не на консоль |
| Хранилище | MEDIA_DIR по умолчанию .data/media. Для s3 задайте S3_BUCKET, AWS_REGION, при необходимости S3_ENDPOINT, AWS_ACCESS_KEY_ID и AWS_SECRET_ACCESS_KEY или роль инфраструктуры. Выберите storage в проекте. Не удаляйте старое хранилище при смене |
| Провайдеры | LITA_PROVIDERS через запятую. Пустое значение отключает OAuth, отсутствующее включает обнаружение по CLIENT_ID. Поле providers в проекте дополнительно ограничивает вход |
| Интеграции | WEBHOOK_URLS через запятую, только HTTPS. LITA_CHANNELS для Telegram и VK. LITA_EXTENSIONS для RSS, Atom и агентов. Внешний ключ JSON равен id проекта |
| Проекты | LITA_PROJECTS_FILE=.deploy/projects.json либо LITA_PROJECTS со всем JSON в одной строке |
| Кодировки | Настройки скачивания остаются персональными в браузере. Для машинного обмена укажите encoding в запросе API |

Все поддерживаемые OAuth-провайдеры задаются через NUXT_OAUTH_<ИМЯ>_CLIENT_ID, CLIENT_SECRET и REDIRECT_URL с общим префиксом. Используйте адрес https://cms.example.org/auth/<имя> и зарегистрируйте его у провайдера. Для входа требуется учётная запись с правильным provider и sub.

| Имена в списке | Дополнительные суффиксы |
| --- | --- |
| oidc | OPENID_CONFIG |
| keycloak | SERVER_URL, REALM |
| microsoft | TENANT |
| okta, auth0, authentik, zitadel | DOMAIN |
| gitlab | BASE_URL для своего GitLab |
| gitea | AUTHORIZATION_URL и TOKEN_URL при необходимости |
| google, github, yandex, discord, linkedin | Стандартные параметры клиента |

Например, для oidc задайте NUXT_OAUTH_OIDC_OPENID_CONFIG. Для oidc и zitadel валидатор допускает публичный клиент без CLIENT_SECRET, если это поддерживает ваш провайдер.

## Начальная конфигурация и обновление

deploy/projects.full.example.json показывает связанные роли, OAuth-аккаунт, сервис, токен, вебхук, автоматизацию, тип статьи и SEO-профиль. Для этого примера нужны OIDC, S3, WEBHOOK_URLS=https://example.org/revalidate, оба канала в LITA_CHANNELS и два разных секрета LITA_SECRET_FEED и LITA_SECRET_HOOK. Замените тестовые адреса своими до включения отправки. Для графа с узлами смотрите deploy/projects.example.json. Параметры детально проверяются теми же правилами, что и в панели.

- revision задаётся для каждого проекта. Первое применение создаёт или обновляет проект с данным id. Повтор той же ревизии сохраняет ручные изменения. Чтобы применить правки, включая смену ключей из tokens или hooks, увеличьте revision. Уменьшение отклоняется. Запись каждого проекта выполняется отдельно. Проверьте аудит после обновления нескольких проектов.
- Посты, медиа и история сохраняются. categories дополняют существующие рубрики. modules и providers заменяют списки. Доступны calendar, flows, feeds, assistant. requireReview управляет согласованием, paused приостанавливает очередь, rss разрешает выдачу ленты с токеном.
- У объектов roles, services, accounts, tokens, hooks, flows должны быть разные короткие id. В базе они получают префикс cfg-. Ссылки в файле пишутся без префикса. Встроенные роли доступны по имени. Укажите days числом от 1 до 3650 или null для бессрочного доступа.
- Пропуск записи не удаляет её. Для отключения укажите active=false. Для отзыва токена уберите запись из tokens, внесите её id в revokeTokens и увеличьте revision. Изменение правила доставки может отменить ожидающие отправки этого правила. Не меняйте id проекта для переименования.
- Сервисный токен состоит из svc_ и 64 строчных шестнадцатеричных символов. Для пользователя префикс pat_. Пример генерации в защищённом терминале — `node -p "'svc_'+require('node:crypto').randomBytes(32).toString('hex')"`. Секрет подписи каждого вебхука должен иметь от 32 символов. Используйте уникальные секреты. В БД токены сохраняются в виде хешей, а ключ подписи вебхука нужен обработчику в исходном виде. Защитите БД и резервные копии.
- Для смены только параметров среды или смонтированных файлов пересборка приложения не нужна. После проверки выполните `docker compose up -d --no-build --force-recreate --wait litavello worker`. При изменении других служб используйте общий запуск.

## Секреты и дополнительные службы

Поддерживаются переменные с суффиксом _FILE для DATABASE_URL, REDIS_URL, LITA_ADMIN, NUXT_APP_SECRET, LITA_CHANNELS, LITA_EXTENSIONS, LITA_PROJECTS, LITA_SECRET_*, NUXT_OAUTH_* и ключей AWS. Например, уберите LITA_ADMIN из .env и задайте LITA_ADMIN_FILE=.deploy/admin.key. Можно использовать /run/secrets/... при подключении Docker secrets к check, litavello и worker. Не задавайте одновременно значение и путь. Для LITA_CHANNELS_FILE удалите значение LITA_CHANNELS={}. Не публикуйте .env, .deploy и вывод docker compose config с раскрытыми параметрами.

- Локальный ИИ. Скопируйте deploy/extensions.example.json в .deploy/extensions.json. Укажите LITA_EXTENSIONS_FILE=.deploy/extensions.json и LITA_LOCAL_HOSTS=ollama. Добавьте compose.ai.yaml в COMPOSE_FILE. Пример для Linux — compose.yaml:compose.infra.yaml:compose.ai.yaml. В Windows разделитель — точка с запятой. Уберите compose.infra.yaml для внешней базы. Первая загрузка модели требует сети и диска. Для закрытого контура подготовьте образ и том models заранее. LITA_OLLAMA_MODEL должен совпадать с model в файле. Для собственного сервера используйте OpenAI-совместимый chat/completions. Произвольные HTTP-хосты не разрешены. Разрешайте только доверенные внутренние имена. Внешние модели и ленты подключайте по HTTPS.
- MCP. Установите COMPOSE_PROFILES=mcp, LITAVELLO_PROJECT, LITAVELLO_TOKEN сервисного аккаунта, отдельный MCP_ACCESS_TOKEN от 32 символов, MCP_HOST и при необходимости MCP_ORIGIN. При смене MCP_PORT обновите MCP_HOST. По умолчанию http://127.0.0.1:3100/mcp разрешает только чтение. Для записи нужны LITAVELLO_WRITE=1 и соответствующие права аккаунта.
- Проверка до сборки проверяет формат и связи, без обращения к БД и внешним провайдерам. При запуске проверяются БД и настроенный Redis. Доступность внешних интеграций проверьте на тестовом проекте.

## Новые параметры 0.8

В .deploy/projects.json задайте installed для списка установленных модулей и modules для включённых. Список встроенных модулей — analytics, inbox, translations, calendar, feeds, flows и assistant. В suite задаются languages для статей, marketplace для управления каталогом, notices для уведомлений в панели, channels и retention для аналитики, monitor для опроса RSS. При изменении конфигурации увеличивайте revision. Модули добавляются в образ до сборки. Каталог позволяет активировать включённые в поставку версии.

Пример для suite.monitor при наличии источника News в feeds и рубрики News в categories.

```json
[{"source":"News","category":"News","minutes":30,"limit":10}]
```

Используйте deploy/providers.example.json как шаблон агентов. Скопируйте нужные записи в agents файла .deploy/extensions.json, замените параметры своими. Для GigaChat нужен действующий токен доступа, его продление выполняется вне приложения. Для Yandex предусмотрен Api-Key. Совместимость конкретной модели и сертификатов проверьте на своём стенде.

Пример цепочки расписания, ИИ, преобразования JSON и отправки POST находится в deploy/workflow.example.json. Добавьте объект в flows проекта. Cron работает в UTC с последней опубликованной статьёй. Пропущенные запуски не воспроизводятся. Запросы уходят только по именам из destinations. Обработчик получателя должен исключать повторы по x-litavello-id.

Для языка панели доступны NUXT_PUBLIC_DEFAULT_LANGUAGE и NUXT_PUBLIC_LANGUAGES. Новые пакеты добавляются в i18n/packs перед сборкой. NUXT_PUBLIC_REPOSITORY выводит ссылку на GitHub в подвале. Значения NUXT_PUBLIC доступны браузеру.

Сайт компании отправляет счётчики с сервера через POST /api/v2/{project}/manage/analytics. Укажите slug опубликованной статьи, event со значением view или click и channel из списка. Нужны права read и metrics. Просмотр статистики требует audit. Это счётчики событий, уникальные посетители не определяются. Отметки прочтения уведомлений локальны для браузера.

## Готовые образы 0.9

Сохраните резервные копии. При обновлении с 0.8 оставьте прежний каталог проекта и тома, остановите старый worker, поменяйте LITA_IMAGE в .env на litavello:0.9.1 для локальной сборки. Не запускайте init повторно. Схему проверяет сервер до запуска очереди. Для отката восстановите резервную копию вместе со старым образом.

Для загрузки готовых образов используйте современный Compose v2 с поддержкой !reset. После настройки .env и .deploy/projects.json добавьте compose.registry.yaml последним в COMPOSE_FILE. Для PostgreSQL и Redis в Linux используйте `COMPOSE_FILE=compose.yaml:compose.infra.yaml:compose.registry.yaml`. На Windows разделяйте пути точкой с запятой.

```sh
docker compose config --quiet
docker compose pull --ignore-buildable
docker compose up -d --no-build --wait
docker compose ps
```

Образы для Linux amd64 хранятся в ghcr.io/npawcompany. Для смены реестра или версии задайте LITA_REGISTRY и LITA_VERSION. В режиме готовых образов настройки проверяются при старте. Для предварительной проверки и локальной сборки используйте обычный набор файлов без compose.registry.yaml и команду node deploy/up.mjs.
