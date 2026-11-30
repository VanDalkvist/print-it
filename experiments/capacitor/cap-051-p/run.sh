#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$here/viewport.ts" "$here/viewport.test.mjs" "$tmp/"
cd "$tmp"
printf '{"type":"module"}\n' > package.json
tsc --strict --target es2022 --module es2022 viewport.ts
node --test viewport.test.mjs
