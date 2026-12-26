# <img src="../public/bird.svg" width="34" alt="Litavello"> Integration examples

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

Choose the company website example for rendering public news or the Compose overlay for bounded log files.

[nuxt](nuxt/) · [`compose.logging.yaml`](compose.logging.yaml) · [`compose.yaml`](../compose.yaml) · [`compose.infra.yaml`](../compose.infra.yaml)

## Русский

Пример Nuxt выводит новости на сайте компании. Дополнительный файл Compose ограничивает размер журналов.

## Docker Compose · PostgreSQL + Redis

On a fresh clone, initialize once with `node deploy/init.mjs --infra` and edit the project in `.deploy/projects.json`. To enable the optional log limits, **replace** the generated COMPOSE_FILE line in `.env` with the line for your platform.

При новой установке выполните `node deploy/init.mjs --infra` и настройте проект в `.deploy/projects.json`. Для ограничения журналов замените строку COMPOSE_FILE в `.env` одним из вариантов.

**Linux / macOS**

```dotenv
COMPOSE_FILE=compose.yaml:compose.infra.yaml:examples/compose.logging.yaml
```

**Windows PowerShell**

```dotenv
COMPOSE_FILE=compose.yaml;compose.infra.yaml;examples/compose.logging.yaml
```

Run from the repository root · Выполните из корня репозитория

```sh
docker compose config --quiet
node deploy/up.mjs
docker compose ps
docker compose logs --tail 50 gateway
```

Open [the dashboard](http://127.0.0.1:3000) with the generated `LITA_ADMIN`. Run `docker compose down` to stop the stack and retain the data volumes. Use the same Compose file list on restart.

Откройте [панель](http://127.0.0.1:3000) с ключом `LITA_ADMIN`. Команда `docker compose down` сохранит тома данных. При следующем запуске используйте тот же набор файлов.
