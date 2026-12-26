# <img src="../public/bird.svg" width="34" alt="Litavello"> Model Context Protocol server

[Litavello](../README.md) · [Русский](../README.ru.md) · [Contributing](../CONTRIBUTING.md)

[Русский](README.ru.md) · [Client example](client.example.json) · [Agent guide](../public/agents/guide.en.md)

Connect one project and one service identity per process. Use Node.js 24. Run `npm ci` inside this directory and start with read-only permissions.

| Setting | Meaning |
| --- | --- |
| `LITAVELLO_URL` | Private HTTPS origin or loopback HTTP |
| `LITAVELLO_PROJECT` | Project identifier, for example `alpha` |
| `LITAVELLO_TOKEN` | Service credential supplied through the client environment |
| `LITAVELLO_WRITE` | Set to `1` to expose writing tools. The service still needs permission. |

## Local client

Configure the client to launch `node /absolute/path/to/litavello/mcp/server.mjs` over stdio. Check the connection with `list_me`, then `list_categories` and `list_types`. Never paste credentials into a prompt.

## Streamable HTTP

Store the settings above and a distinct high-entropy `MCP_ACCESS_TOKEN` of at least 32 characters in a private `.env.mcp` file.

```sh
node --env-file=.env.mcp http.mjs
```

Send authenticated POST requests to `http://127.0.0.1:3100/mcp` with the MCP access token as a Bearer credential. For remote clients, use an internal HTTPS proxy, retain Host, Origin and Authorization, set `MCP_HOST` to the external host and allow the trusted web origin with `MCP_ORIGIN`. Limit request size and rate. This stateless endpoint has no OAuth discovery. Restart with a new token to rotate access.
