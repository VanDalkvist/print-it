#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p evidence/native
export LC_ALL=C
capture(){
  local name="$1" signature="$2" tmp="evidence/native/$1.tmp"
  if adb exec-out run-as app.printit.smoke cat "files/$name" > "$tmp" 2>> evidence/native/collection-errors.txt &&
      python3 -c 'import sys; from pathlib import Path; assert Path(sys.argv[1]).read_bytes().startswith(bytes.fromhex(sys.argv[2]))' "$tmp" "$signature"; then
    mv "$tmp" "evidence/native/$name"
  else
    rm -f "$tmp"
  fi
}
collect(){
  capture adapter.pdf 25504446
  capture bridge-source.pdf 25504446
  for stage in print-open print-destinations print-ready print-picker print-final bridge-web bridge-open bridge-destinations bridge-ready bridge-picker bridge-return bridge-final editor-resize-before editor-resize-smaller editor-resize-larger editor-resize-undone editor-entry editor-picker-initial editor-import editor-sheet editor-restored editor-open editor-destinations editor-ready editor-picker editor-return editor-final share-cold share-warm share-full share-link; do
    capture "$stage.png" 89504e470d0a1a0a
    capture "$stage.xml" 3c
  done
  adb logcat -d -t 1200 > evidence/native/logcat.txt || true
  local saved
  saved="$(adb shell 'find /sdcard/Download /sdcard/Documents -name print-it-calibration.pdf -type f 2>/dev/null || true' | tr -d '\r' | sed -n '1p')" || true
  if [[ -n "$saved" ]]; then adb pull "$saved" evidence/native/system-save.pdf || true; fi
  saved="$(adb shell 'find /sdcard/Download /sdcard/Documents -name print-it-bridge.pdf -type f 2>/dev/null || true' | tr -d '\r' | sed -n '1p')" || true
  if [[ -n "$saved" ]]; then adb pull "$saved" evidence/native/bridge-save.pdf || true; fi
  saved="$(adb shell 'find /sdcard/Download /sdcard/Documents -name print-it-editor.pdf -type f 2>/dev/null || true' | tr -d '\r' | sed -n '1p')" || true
  if [[ -n "$saved" ]]; then adb pull "$saved" evidence/native/editor-save.pdf || true; fi
}
trap collect EXIT
# Keep debug APK installed until evidence is collected; Gradle connected
# test cleanup otherwise uninstalls the app before run-as can read files.
adb install android/app/build/outputs/apk/debug/app-debug.apk
adb install -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
python3 -c 'from pathlib import Path; import base64; Path("evidence/native/pattern.png").write_bytes(base64.b64decode(Path("fixtures/pattern.b64").read_text().strip(),validate=True))'
adb shell mkdir -p /sdcard/Download
adb push evidence/native/pattern.png /sdcard/Download/print-it-pattern.png
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/print-it-pattern.png > evidence/native/fixture-scan.txt || true
adb shell pm list instrumentation
adb shell am instrument -w -r app.printit.smoke.test/androidx.test.runner.AndroidJUnitRunner | tee evidence/native/instrumentation.txt
python3 verify-instrumentation.py evidence/native/instrumentation.txt
collect
test -s evidence/native/system-save.pdf
test -s evidence/native/adapter.pdf
test -s evidence/native/bridge-source.pdf
test -s evidence/native/bridge-save.pdf
test -s evidence/native/editor-save.pdf
cmp ../cap-040-p/calibration.pdf evidence/native/adapter.pdf
"$RUNNER_TEMP/pdf-oracle/bin/python" -c 'import sys; from pathlib import Path; sys.path.insert(0,"../cap-020-p"); from probe import verify; [verify(Path("evidence/native")/name) for name in ("system-save.pdf","bridge-source.pdf","bridge-save.pdf")]'
"$RUNNER_TEMP/pdf-oracle/bin/python" verify-editor-pdf.py evidence/native/editor-save.pdf native
