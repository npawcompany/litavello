#!/usr/bin/env bash
# This script runs on an isolated read-only CI runner. No production credentials.
set -euo pipefail
version=$(node -p 'require("./package.json").version')
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
for pkg in sdk worker mcp; do
  test "$version" = "$(node -p "require('./$pkg/package.json').version")"
done
if [[ $GITHUB_REF_TYPE == tag ]]; then test "$GITHUB_REF_NAME" = "v$version"; fi
echo "version=$version" >> "$GITHUB_OUTPUT"
out="$RUNNER_TEMP/release"
mkdir -p "$out"
tool="$RUNNER_TEMP/trivy.tar.gz"
curl -fsSL --retry 4 https://github.com/aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_Linux-64bit.tar.gz -o "$tool"
echo "c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6  $tool" | sha256sum --check
tar -C "$RUNNER_TEMP" -xzf "$tool" trivy
trivy="$RUNNER_TEMP/trivy"
"$trivy" --version
"$trivy" image --download-db-only
names=(litavello litavello-worker litavello-gateway litavello-mcp)
refs=()
image() {
  local name=$1
  shift
  local ref="ghcr.io/$GITHUB_REPOSITORY_OWNER/$name:$version"
  docker build --platform linux/amd64 --provenance=false \
    --label "org.opencontainers.image.source=https://github.com/$GITHUB_REPOSITORY" \
    --label "org.opencontainers.image.revision=$GITHUB_SHA" \
    --label "org.opencontainers.image.version=$version" \
    --label "org.opencontainers.image.authors=Apinyan Gor <https://apinyan.pro>" \
    --label "org.opencontainers.image.licenses=MIT" \
    --label "org.opencontainers.image.title=$name" -t "$ref" "$@"
  refs+=("$ref")
}
image litavello .
image litavello-worker --target queue .
image litavello-gateway ./gateway
image litavello-mcp ./mcp
failed=0
for i in "${!names[@]}"; do
  name="${names[i]}"
  ref="${refs[i]}"
  echo "Checking $ref"
  opts=(--image-src docker --skip-db-update --no-progress --scanners vuln)
  "$trivy" image "${opts[@]}" --format cyclonedx --output "$out/$name.cdx.json" "$ref"
  jq -e '.bomFormat=="CycloneDX" and (.components|length>0)' "$out/$name.cdx.json" >/dev/null
  "$trivy" image "${opts[@]}" --severity HIGH,CRITICAL --format json --output "$RUNNER_TEMP/$name.json" "$ref"
  jq -e '.Results|type=="array"' "$RUNNER_TEMP/$name.json" >/dev/null
  jq -r '[.Results[].Vulnerabilities[]?] | group_by(.Severity)[] | "\(.[0].Severity) findings: \(length)"' "$RUNNER_TEMP/$name.json"
  if jq -e 'any(.Results[].Vulnerabilities[]?; .Severity=="CRITICAL" and (.FixedVersion // "")!="")' "$RUNNER_TEMP/$name.json" >/dev/null; then
    echo "::error::Fixable critical dependencies in $name"
    jq -r '.Results[].Vulnerabilities[]? | select(.Severity=="CRITICAL" and (.FixedVersion // "")!="") | [.PkgName,.InstalledVersion,.FixedVersion]|@tsv' "$RUNNER_TEMP/$name.json"
    failed=1
  fi
done
test "$failed" = 0
(cd sdk && npm pack --ignore-scripts --pack-destination "$out")
sdk="litavello-sdk-$version.tgz"
mkdir -p "$RUNNER_TEMP/sdk-test"
npm install --prefix "$RUNNER_TEMP/sdk-test" --ignore-scripts --no-audit "$out/$sdk"
(cd "$RUNNER_TEMP/sdk-test" && node --input-type=module -e "import {litavello,renderDocument} from 'litavello-sdk'; if ([litavello,renderDocument].some(x=>typeof x!=='function')) process.exit(1)")
if [[ $GITHUB_EVENT_NAME == push && $GITHUB_REPOSITORY == npawcompany/litavello && ( $GITHUB_REF_TYPE == tag || $RELEASE_REQUEST == true ) ]]; then
  docker save -o "$out/images.tar" "${refs[@]}"
  cp CHANGELOG.md "$out/"
  (cd "$out" && sha256sum images.tar CHANGELOG.md "$sdk" *.cdx.json > build.sha256)
fi
