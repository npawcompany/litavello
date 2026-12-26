# Litavello · Releases

[Project](README.md) · [Author portfolio](https://apinyan.pro) · [Actions](https://github.com/npawcompany/litavello/actions)

## GitHub

Align the version in package.json, sdk, mcp, worker, Compose, lockfiles and UI. Update CHANGELOG.md. Push a stable vX.Y.Z tag matching the manifest or merge a commit with `[release]` in its message to main. CI tests both builds and Compose first. The release job publishes Linux amd64 images, a versioned npm tarball, SHA256SUMS and a GitHub release. Existing releases are immutable in this workflow. The GitHub Packages mirror uses `@npawcompany/litavello-sdk`. Select public visibility in each package's settings on first publication.

## Optional registries

Set the GitHub Actions variable `DOCKERHUB_USERNAME` to your verified Docker ID and store a dedicated write token as the repository secret `DOCKERHUB_TOKEN`. Create public repositories named litavello, litavello-worker, litavello-gateway and litavello-mcp under the same ID. The mirror copies release images from GHCR.

For npm use the `litavello-sdk` name only after confirming ownership or availability. For a first release, run `npm login` and `npm publish --access public` inside sdk on a trusted workstation with the correct account. For subsequent releases configure npm trusted publishing for npawcompany/litavello and ci.yml, then set the Actions variable `NPM_TRUSTED` to `true`. Run the workflow manually on main to retry enabled mirrors for an existing release. Never commit credentials.

## Русский

Тег vX.Y.Z или коммит с пометкой `[release]` в main запускает выпуск после тестов. Образы и архив SDK привязаны к версии. Для Docker Hub задайте логин в переменных GitHub Actions и ключ в секретах. Для npm настройте доверенную публикацию ci.yml после первого выпуска под своим аккаунтом. Публичность пакетов в GitHub проверяйте отдельно от видимости репозитория.
