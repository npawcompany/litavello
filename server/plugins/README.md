# <img src="../../public/bird.svg" width="34" alt="Litavello"> Startup and worker

[Litavello](../../README.md) · [Русский](../../README.ru.md) · [Contributing](../../CONTRIBUTING.md)

Inspect events.ts for startup validation. Timers now live in [worker](../../worker/). Run one active worker per deployment to process pending tasks.

[`events.ts`](events.ts) · [`compose.yaml`](../../compose.yaml)

## Русский

В events.ts находятся проверки запуска. Таймеры вынесены в [worker](../../worker/). Для обработки очереди оставляйте один активный процесс worker.
