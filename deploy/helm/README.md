# <img src="../../public/bird.svg" width="34" alt="Litavello"> Helm installation

Use a dedicated namespace. Provision the existing Secret `litavello-runtime` with environment keys from [example.env](../../example.env). At minimum set distinct random `LITA_ADMIN` and `NUXT_APP_SECRET` of 32 or more characters, `LITA_AUTH_MODE=single`, `LITA_PROJECTS=[]` and a backup schedule. Use a secret manager. Supply direct environment values instead of Compose file paths. Never put credentials in values.yaml. External PostgreSQL and Redis use DATABASE_URL and REDIS_URL.

```sh
helm lint deploy/helm --strict
helm template news deploy/helm --set persistence.existingClaim=my-volume
helm upgrade --install news deploy/helm -n newsroom --wait --timeout 5m
kubectl -n newsroom port-forward service/news-news 3000:80
```

The single pod shares a writable volume across the newsroom and worker. Recreate upgrades involve downtime. Keep one replica. Verify volume group 1000 can write, snapshot before upgrading, and use an existing claim when reinstalling. For TLS set ingress.enabled, host, className and tlsSecret and match networkPolicy.ingressNamespace to the controller. Same-namespace clients can use the gateway. Enforce the policy with a compatible CNI. Restrict controller access to internal users and set its request limit to 24 MB. The optional MCP sidecar uses its own Secret and listens on loopback for port forwarding only. Restart the pod after a Secret update.

## Русский

Создайте отдельное пространство имён и Secret с переменными окружения. Конфиденциальные данные в values.yaml не добавляйте. Установите чарт командами выше и проверьте /api/ready. Один экземпляр приложения и обработчик используют общий том. До обновления сделайте снимок. Включайте Ingress только с TLS и сетевой политикой. После изменения Secret перезапустите Pod.
