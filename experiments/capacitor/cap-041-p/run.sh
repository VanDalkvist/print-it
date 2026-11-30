#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$here/print-contract.ts" "$here/print-contract.test.mjs" "$tmp/"
cd "$tmp"
printf '{"type":"module"}\n' > package.json
tsc --strict --target es2022 --module es2022 print-contract.ts
node --test print-contract.test.mjs
