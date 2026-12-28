# Litavello · Signed releases

[Workflow](.github/workflows/ci.yml) · [Runs](https://github.com/npawcompany/litavello/actions/workflows/ci.yml) · [Repository policy](SECURITY.md) · [Apinyan Gor](https://apinyan.pro)

## Maintainer checklist

1. Align the version in the app, worker, MCP, SDK, lockfiles, Compose files, examples, UI and changelog. Regenerate API references and the GitHub overview. Open a pull request. Review every change to workflows, package scripts and container definitions.
2. Require successful test and compose checks. Both jobs have read-only repository access. The latter checks the SDK, builds all four images, runs Trivy and creates a CycloneDX SBOM per image. Any critical finding, a high finding with a known fix, a missing inventory or a scanner error stops the release. Review remaining high findings separately.
3. Merge with a message containing `[release]` on main, or push a matching vX.Y.Z tag on the current main commit. Use only one trigger. Confirm the SHA, workflow diff and scan results in Actions before approving production. Do not approve a deployment from an unfamiliar revision. The owner can approve their own release in a single-maintainer installation.
4. The production job loads the scanned images, checks their labels, publishes linux/amd64 images to GHCR, verifies anonymous pulls and signs digests and SHA256SUMS via GitHub OIDC and Cosign. The GitHub release includes source.txt, images.txt, the SDK tarball, four inventories and the signature bundle. No signing key belongs in GitHub.
5. The scoped GitHub package uses the built-in GitHub token. Docker Hub and npm have independent jobs. Approve production again for the enabled package and mirror jobs. To retry distribution of a signed release, run the workflow manually on main and specify the published version as X.Y.Z. An empty input selects the main version. Backfills of older SDK versions use a separate npm tag to preserve latest. This does not recreate a release. Earlier unsigned archives cannot use this path. A failed push may leave partial registry uploads. Inspect existing tags before retrying. The workflow downloads and verifies draft assets before publication. If it fails, compare the draft with the original run, recover missing assets only from that same signed build and verify them before publishing. If the build cannot be recovered, leave the draft unpublished and use a fresh patch version. Never replace a published tag.

## External registries

| Set on GitHub | Value |
| --- | --- |
| Environment production → Secrets → DOCKERHUB_TOKEN | Dedicated, expiring Docker Hub credential with read and write access and no delete access |
| Repository → Actions → Variables → DOCKERHUB_USERNAME | Docker ID for all four repositories. Set this last to enable the job |
| Repository → Actions → Variables → NPM_TRUSTED | Set to true only after configuring npm trusted publishing |

Create public Docker Hub repositories named litavello, litavello-worker, litavello-gateway and litavello-mcp. Publication copies the signed GHCR digests under the version tag and checks the publicly pulled image ID. Verify the upstream GHCR signature using the commands below.

For first publication of litavello-sdk, verify the tarball from the signed release. Check the account with npm whoami and use npm publish with interactive 2FA on a trusted machine. No npm token is accepted by CI. Configure npm → package settings → Trusted Publisher → GitHub Actions just before the next version. Use owner npawcompany, repository litavello, workflow ci.yml, environment production and allow npm publish. Validate the publisher by publishing a new version within two days. A skipped existing version does not validate the publisher.

## Verify a release

Use GitHub CLI and Cosign 3.1.7. For a tag-triggered release, replace refs/heads/main in the identity with refs/tags/v0.14.0. Check source.txt against the expected commit before deploying. Run in an empty directory.

```bash
set -euo pipefail
gh release download v0.14.0 --repo npawcompany/litavello
identity=https://github.com/npawcompany/litavello/.github/workflows/ci.yml@refs/heads/main
issuer=https://token.actions.githubusercontent.com
cosign verify-blob --bundle SHA256SUMS.sigstore.json --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" SHA256SUMS
sha256sum --check --strict SHA256SUMS
test "$(cat source.txt)" = "$(gh api repos/npawcompany/litavello/commits/v0.14.0 --jq .sha)"
while read -r image; do
  cosign verify --certificate-identity "$identity" --certificate-oidc-issuer "$issuer" "$image"
done < images.txt
```

## Выпуск и настройка зеркал

Обновите версии всех четырёх пакетов и создайте PR. После проверки объедините изменения в main с отметкой `[release]` или создайте тег текущего коммита main. Перед подтверждением production проверьте SHA, изменения сценариев и результат Trivy. Используйте команды выше для проверки подписей и контрольных сумм.

Единственный внешний секрет для публикации образов — DOCKERHUB_TOKEN в окружении production. В переменных репозитория задайте DOCKERHUB_USERNAME после создания четырёх публичных репозиториев. Для первой публикации SDK используйте проверенный архив и локальный вход npm с 2FA. Перед следующим релизом настройте доверенную публикацию в npm для npawcompany/litavello, ci.yml, production и задайте переменную NPM_TRUSTED=true. Первую публикацию через OIDC выполните в течение двух дней. Повторную доставку подписанного релиза можно запустить вручную в Actions из main, указав номер версии без v. Подтвердите production для выпуска, затем для доставки пакетов. Если проверка черновика не прошла, восстанавливайте файлы только из той же подписанной сборки или выпускайте новую версию. Образ MCP публикуется вместе с остальными. Ключи проектов и доступы MCP задаются только при развёртывании.
