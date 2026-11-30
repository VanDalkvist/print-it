#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/unit" "$tmp/src/app" "$tmp/src/sheet"
cp "$here/src/app/session.ts" "$here/src/app/contracts.ts" "$tmp/src/app/"
cp "$here/src/sheet/model.ts" "$tmp/src/sheet/"
cp "$here/unit/session.test.mjs" "$tmp/unit/"
cd "$tmp"
tsc --strict --target es2022 --module commonjs --outDir dist src/app/session.ts src/app/contracts.ts src/sheet/model.ts
node --test unit/session.test.mjs
