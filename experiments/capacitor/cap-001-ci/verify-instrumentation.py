"""Fail closed on missing, failed or incomplete AndroidJUnitRunner results."""
import re
import sys
from pathlib import Path

EXPECTED = {
    ("app.printit.smoke.probe.ImageProbeTest", "realContentResolverAndExifOrientation"),
    ("app.printit.smoke.probe.ImageProbeTest", "rejectedUriLinkAndInvalidImage"),
    ("app.printit.smoke.probe.PrintProbeTest", "mediaAndActualParcelFileDescriptor"),
    ("app.printit.smoke.probe.PrintProbeTest", "systemSaveAsPdf"),
    ("com.getcapacitor.myapp.ExampleInstrumentedTest", "useAppContext"),
    ("app.printit.smoke.probe.PrintProbeTest", "webViewButtonSavesActualPdf"),
    ("app.printit.smoke.probe.PrintProbeTest", "editorImportAndSystemSave"),
    ("app.printit.smoke.probe.PrintProbeTest", "sharedImageColdAndWarm"),
}


def verify(raw):
    status = {}
    passed = set()
    for line in raw.splitlines():
        if line.startswith("INSTRUMENTATION_STATUS: "):
            key, sep, value = line[len("INSTRUMENTATION_STATUS: "):].partition("=")
            if sep:
                status[key] = value
        elif line.startswith("INSTRUMENTATION_STATUS_CODE: "):
            code = int(line.split(": ", 1)[1])
            if code == 0:
                pair = (status.get("class"), status.get("test"))
                if pair not in EXPECTED or pair in passed:
                    raise ValueError(f"Unexpected/duplicate test completion: {pair}")
                passed.add(pair)
            elif code != 1:
                raise ValueError(f"Instrumentation test failed or skipped: {status.get('class')}.{status.get('test')} ({code})")
            status = {}
    if passed != EXPECTED or not re.search(rf"^OK \({len(EXPECTED)} tests\)\s*$", raw, re.M):
        raise ValueError(f"Missing actual successful tests: {EXPECTED - passed}")
    if re.findall(r"^INSTRUMENTATION_CODE: (-?\d+)\s*$", raw, re.M) != ["-1"]:
        raise ValueError("Missing successful instrumentation termination")
    print(f"PASS all {len(EXPECTED)} named Android instrumentation tests")


if __name__ == "__main__":
    verify(Path(sys.argv[1]).read_text())
