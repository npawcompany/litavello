# <img src="../public/bird.svg" width="34" alt="Litavello"> HTTP gateway

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

Send UPDATE requests to this entry point. The gateway forwards a POST with X-HTTP-Method-Override to Nitro. Expose only the gateway on the private network.

[`server.py`](server.py) · [`requirements.txt`](requirements.txt) · [`Dockerfile`](Dockerfile)

## Русский

Направляйте UPDATE через шлюз. Он передаёт POST с заголовком X-HTTP-Method-Override в Nitro. Открывайте во внутренней сети только вход шлюза.
