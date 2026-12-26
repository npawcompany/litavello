# <img src="../../../../public/bird.svg" width="34" alt="Litavello"> Website endpoints

[Litavello](../../../../README.md) · [Русский](../../../../README.ru.md) · [Contributing](../../../../CONTRIBUTING.md)

The webhook handler checks the signature, timestamp, project and event ID. Add persistent deduplication by ID before invalidating a cache.

[`litavello-event.post.ts`](litavello-event.post.ts) · [`rss.xml.get.ts`](rss.xml.get.ts) · [news](news/) · [litavello-media](litavello-media/)

## Русский

Обработчик проверяет подпись, время, проект и ID события. Перед очисткой кеша добавьте хранение обработанных ID для защиты от повторов.
