#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -d "$out" app/src/main/java/app/printit/ImageBounds.java checks/ImageBoundsTest.java
java -cp "$out" app.printit.ImageBoundsTest
