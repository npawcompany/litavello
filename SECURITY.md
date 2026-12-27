# Security

Run the editorial console on a trusted internal network. Keep write tokens server-side. Grant metrics access to a dedicated service and enforce rate limits and deduplication in the company proxy. Never expose model credentials or raw webhook secrets in client code.

Report sensitive problems privately to repository maintainers via GitHub private vulnerability reporting when enabled, or through a verified private contact. Do not post live tokens, personal data or deployment logs in public issues.

## Upgrade to 0.11.0

Stop the app and queue worker together. Snapshot the whole SQL database, media, private volumes and configuration. A portable editorial archive omits accounts and secrets. Retain the old images. Set a fresh random `LITA_GATEWAY_SECRET` of at least 32 characters in the existing .env. New installations generate it through `node deploy/init.mjs`. Validate with the preflight in `node deploy/up.mjs`. First boot separates key hashes into an indexed SQL table. Existing HTML is converted on edit. Verify a draft, delivery and revocation before reopening traffic. To roll back, stop both processes and restore the matching pre-upgrade database, volumes and images.

## API trust and rotation

Use private HTTPS. Keep the Nuxt upstream private. The gateway discards incoming forwarding headers and sends its direct peer address with the shared secret. If another proxy sits in front, enforce end-user CIDRs there. Set a different Redis prefix per installation.

Use `LITA_API_AUTH_MODE=hybrid` and `LITA_JWT_ENABLED=true` for a staged transition. Set issuer, dedicated API audience, HTTPS JWKS URI and explicit bindings as shown in example.env. For multiple providers, mount a JSON array in `LITA_JWT_ISSUERS_FILE`. Each entry takes issuer, audience, jwksUri and bindings. Require a short-lived access JWT with exp, iat, sub and space-separated scope or scp. Only RS256 and ES256 are accepted. Permissions intersect the binding, token and active service role. Disable the service to stop that identity. JWT-only mode excludes opaque API credentials and the built-in exchange. Console sign-in has its own policy.

For machine accounts enable `LITA_OAUTH_CLIENT_CREDENTIALS=true`. Use HTTP Basic with client ID `project.service` and a service secret at `POST /api/oauth-token`. Send form-encoded `grant_type=client_credentials` and optional scope. Prefer clientOnly. Grants inherit parent restrictions and stop working on revocation. Unscoped keys carry the owner's role. Limit privileges explicitly. Set `LITA_TOKEN_ALLOW_PERMANENT=false` to disallow new non-expiring keys. Review existing keys separately.

Example .deploy/rotations.json for `LITA_ROTATION_TARGETS_FILE=.deploy/rotations.json` with OAuth enabled and an existing service.

```json
[{"name":"website","project":"alpha","service":"cfg-site","clientOnly":true,"scopes":["posts:read","seo:read"],"networks":["10.20.0.0/16"],"rateLimit":{"requests":120,"window":60}}]
```

Run one rotation writer. Share the rotations volume read-only with a trusted consumer running under the matching UID. It can read all files in that volume. Reopen /app/.rotations/website.token on exchange. The app replaces the file atomically and retires the prior secret after LITA_ROTATION_GRACE_SECONDS. Removing a target or changing policy invalidates the earlier policy on restart. Revoke compromised keys immediately. Monitor renewal errors and last use. The warning in the console is visual only. Keep credentials out of browser code, URLs, event payloads and logs.

## Release controls introduced in 0.11.1

The default branch uses pull requests and mandatory test and compose checks. CODEOWNERS routes reviews to @npawcompany. The production environment is a separate trust boundary. Check the exact triggering SHA against main, especially on tag runs. Never approve unreviewed workflow edits. Restrict production to main and version tags matching v*.*.*. Disable administrator bypass and require the owner to approve deployments. If another maintainer joins, require independent review and prevent self-review.

Use default CodeQL analysis for Actions, JavaScript/TypeScript and Python. Keep secret scanning, push protection and Dependabot alerts enabled. Pin external actions to full commit SHAs. Treat automated dependency pull requests as code changes that need review. Never pass deployment secrets to pull request builds.

Only the Docker Hub job needs an external secret. Revoke a compromised token at the issuer immediately, replace it in production, review deployment logs and registry history, and quarantine affected artifacts. Removing a credential from Git history alone cannot revoke it. See [release verification](PUBLISHING.md).
