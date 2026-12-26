# <img src="../public/bird.svg" width="34" alt="Litavello"> Сервер MCP

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

## Локальное подключение

Сервер для клиента с поддержкой stdio. Установите Node.js 24. В этом каталоге выполните npm ci. Настройте запуск через абсолютный путь к server.mjs в клиенте. Сервер запускается клиентом, HTTP-порт не нужен. Для локальной проверки используйте адрес запущенной серверной версии Litavello, а не браузерное демо.

    {
      "mcpServers": {
        "litavello": {
          "command": "node",
          "args": ["/opt/litavello/mcp/server.mjs"]
        }
      }
    }

Передайте в окружение процесса LITAVELLO_URL, LITAVELLO_PROJECT, LITAVELLO_TOKEN. Пример адреса http://127.0.0.1:3000. Для удаленного сервера используйте HTTPS. Держите секрет в хранилище клиента или переменных окружения. Не отправляйте его в чат.

Без LITAVELLO_WRITE=1 доступны инструменты чтения. Для сайта применяйте роль reader, для работы автора с черновиками — author. Начните с list_me, list_categories, list_types. Подробные форматы, ограничения и операции см. в [руководстве агента](../public/agents/guide.md). Помимо права записи в MCP нужны права на стороне проекта. Полный проверочный сценарий запускается из корня основного проекта командой npm test после npm run build:server.

## Streamable HTTP

Для удаленных клиентов запустите node --env-file=.env.mcp http.mjs из этой папки после npm ci. Один процесс обслуживает один проект с единым набором прав. Пример переменных

    LITAVELLO_URL=http://127.0.0.1:3000
    LITAVELLO_PROJECT=alpha
    LITAVELLO_TOKEN=<ключ отдельного сервиса с правом чтения>
    LITAVELLO_WRITE=0
    MCP_ACCESS_TOKEN=<отдельная случайная строка из 64 hex-символов>
    MCP_PORT=3100
    MCP_HOST=mcp.company.example
    MCP_ORIGIN=https://client.company.example

Закрытый HTTPS-прокси должен сохранить Host, Authorization и Origin, ограничить размер тела и частоту запросов, направлять только POST /mcp на 127.0.0.1:3100. Клиент передает Authorization Bearer с MCP_ACCESS_TOKEN. Без MCP_ORIGIN запросы с Origin запрещены. Для локальной проверки без прокси удалите MCP_HOST, используйте http://127.0.0.1:3100/mcp. Статический Bearer не реализует OAuth discovery. Сервер работает без сессий и исходящих уведомлений. Для разных уровней доступа используйте отдельные процессы, порты, ключи и сервисные аккаунты. Для ротации смените ключ и перезапустите процесс.

[English](README.md) · [Litavello](../README.ru.md)
