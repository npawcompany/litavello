# <img src="../../public/bird.svg" width="34" alt="Litavello"> Continuous integration

[Project](../../README.md) · [Workflow](ci.yml) · [Run history](https://github.com/npawcompany/litavello/actions/workflows/ci.yml)

Two independent jobs run on pushes and pull requests with read-only repository access.

| Job | What it checks | Reproduce locally |
| --- | --- | --- |
| `test` | Server build, API, permissions, integrations, deployment settings and browser demo | [Test sequence](../../scripts/README.md) |
| `compose` | Compose configuration, image builds, PostgreSQL, Redis, worker and gateway | [Deployment guide](../../deploy/README.md) |

The disposable runner generates its own secrets. Volume removal belongs only in this temporary environment. Preserve volumes on a real installation.

## Русский

Задание `test` проверяет сборки и API. Задание `compose` проверяет конфигурации, запускает контейнеры с PostgreSQL и Redis и отправляет запрос через шлюз. Если тест не прошёл, откройте журнал нужного шага. Удаление томов в последнем шаге допустимо только на временном стенде.
