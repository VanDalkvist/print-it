#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p evidence/native
export LC_ALL=C
collect(){
  adb exec-out run-as app.printit.smoke cat files/adapter.pdf > evidence/native/adapter.pdf || true
  adb exec-out run-as app.printit.smoke cat files/print-screen.png > evidence/native/print-screen.png || true
  adb exec-out run-as app.printit.smoke cat files/print-window.xml > evidence/native/print-window.xml || true
  adb logcat -d -t 1200 > evidence/native/logcat.txt || true
  local saved
  saved="$(adb shell 'find /sdcard/Download /sdcard/Documents -name print-it-calibration.pdf -type f 2>/dev/null || true' | tr -d '\r' | sed -n '1p')" || true
  if [[ -n "$saved" ]]; then adb pull "$saved" evidence/native/system-save.pdf || true; fi
}
trap collect EXIT
(cd android && ./gradlew --no-daemon :app:connectedDebugAndroidTest)
collect
test -s evidence/native/system-save.pdf
test -s evidence/native/adapter.pdf
cmp ../cap-040-p/calibration.pdf evidence/native/adapter.pdf
# The system spooler must preserve physical placement; compare independent raster geometry.
"$RUNNER_TEMP/pdf-oracle/bin/python" -c 'import sys; from pathlib import Path; sys.path.insert(0,"../cap-020-p"); from probe import verify; verify(Path("evidence/native/system-save.pdf"))'
