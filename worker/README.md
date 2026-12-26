# <img src="../public/bird.svg" width="32" alt="Litavello"> Queue worker

[Project](../README.md) · [Process](index.mjs) · [Deployment](../DOCKER.md)

Run one worker per database. It processes scheduled stories, feed imports and deliveries without listening on an HTTP port. Compose supplies the same database, media volume and project configuration to the application and worker. For local development run `node --env-file=.env --import ./deploy/load.mjs worker/index.mjs` in the repository root. SIGTERM finishes the current pass. Set `LITA_WORKER=off` to suspend processing.

## Русский

Запускайте один обработчик на базу. Он выполняет расписание, импорт лент и доставку событий без HTTP-сервера. Используйте ту же базу и медиатеку, что у редакции. Для остановки очереди в Compose задайте `LITA_QUEUE_WORKER=off` и пересоздайте контейнер.
