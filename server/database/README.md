# <img src="../../public/bird.svg" width="32" alt="Litavello"> Storage and migrations

[Project](../../README.md) · [Repository](repository.mjs) · [Schema history](migrations.mjs) · [Tests](../../scripts/check-migrations.mjs)

The repository owns project revisions, session rows and traffic counters. The application checks permissions before calling it. Revision checks reject competing writes. PostgreSQL serializes migrations using a transaction lock. SQLite uses an immediate transaction.

Back up the database and media, stop writers, then run `pnpm run db:migrate` from the repository root with the target database settings. In Docker, startup runs the same migrations inside the container. Avoid creating a second local SQLite database on the host. Append new migrations and preserve previous checksums. For a downgrade restore the backup with its matching app version.

## Русский

Репозиторий данных отвечает за версии проектов, сессии и статистику. Перед обновлением сделайте резервную копию базы и медиа и остановите запись. В Docker миграции выполняются при запуске. Не меняйте применённые шаги. Для возврата на предыдущую версию восстановите соответствующую резервную копию.
