#!/usr/bin/env bash
set -eu
d="$(mktemp -d)"
trap 'rm -rf "$d"' EXIT
(cd sdk && npm pack --ignore-scripts --silent --pack-destination "$d")
cp scripts/check-sdk-types.mts "$d"
mkdir -p "$d/node_modules/litavello-sdk"
tar xzf "$d"/*.tgz -C "$d/node_modules/litavello-sdk" --strip-components=1
ls "$d/node_modules/litavello-sdk"
node_modules/.bin/tsc --ignoreConfig --noEmit --strict --module nodenext --target es2022 "$d/check-sdk-types.mts"
