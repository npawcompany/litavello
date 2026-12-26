# Litavello MCP 0.8.0

Use Node 24 and npm ci in this directory. Supply LITAVELLO_URL, LITAVELLO_PROJECT and LITAVELLO_TOKEN in the client environment. The URL must point to the internal application over HTTPS or loopback HTTP. Use a separate service account and restrict its role. Start node server.mjs for stdio. Tools are read-only unless LITAVELLO_WRITE=1. Write tools manage drafts, upload images and submit reviews. See ../public/agents/guide.en.md.

For Streamable HTTP set MCP_ACCESS_TOKEN to a distinct high-entropy secret at least 32 characters long. Start node --env-file=.env.mcp http.mjs. Default address is http://127.0.0.1:3100/mcp. Use an internal HTTPS reverse proxy, preserve Host, Origin and Authorization, limit request sizes and rate, set MCP_HOST to the exact external host and MCP_ORIGIN to the exact trusted web origin if needed. The client sends a Bearer token in Authorization. This stateless endpoint accepts POST and does not provide OAuth discovery. Isolate projects and roles with separate processes, ports and credentials. Rotate by restarting with a new secret.

[Русский](README.ru.md) · [Litavello](../README.md)
