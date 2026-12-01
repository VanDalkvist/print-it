"""Install isolated debug probe sources into the generated Capacitor Android project."""
from pathlib import Path
from PIL import Image
import shutil

root = Path(__file__).resolve().parent
android = root / "android/app"
debug = android / "src/debug"
java = debug / "java/app/printit/smoke/probe"
tests = android / "src/androidTest/java/app/printit/smoke/probe"
assets = debug / "assets"
for directory in (java, tests, assets, debug / "res/xml"):
    directory.mkdir(parents=True, exist_ok=True)
for exp, sources in (("cap-040-a", ["ExactPrintAdapter.java", "ProbeActivity.java"]),
                     ("cap-030-a", ["ImageIntake.java", "ProbeFileProvider.java"]),
                     ("cap-000-b", ["CalibrationPrintPlugin.java"]),
                     ("cap-000-c", ["ImageImportPlugin.java"])):
    for source in sources:
        shutil.copyfile(root.parent / exp / source, java / source)
for exp, source in (("cap-040-a", "PrintProbeTest.java"), ("cap-030-a", "ImageProbeTest.java")):
    shutil.copyfile(root.parent / exp / source, tests / source)
for exp, source in (("cap-040-p", "PdfCopy.java"), ("cap-030-p2", "BoundedImageInput.java")):
    (java / source).write_text("package app.printit.smoke.probe;\n" + (root.parent / exp / source).read_text())
shutil.copyfile(root.parent / "cap-040-p/calibration.pdf", assets / "calibration-probe.pdf")
Image.new("RGB", (8, 6), "red").save(assets / "input-probe.png")
exif = Image.Exif()
exif[274] = 6
Image.new("RGB", (8, 6), "blue").save(assets / "oriented-probe.jpg", exif=exif)
Image.new("RGB", (4000, 8), "green").save(assets / "wide-probe.png")
(assets / "broken-probe.png").write_bytes(b"not an image")
(debug / "AndroidManifest.xml").write_text("""<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application>
    <activity android:name="app.printit.smoke.probe.ProbeActivity" android:exported="false" />
    <provider android:name="app.printit.smoke.probe.ProbeFileProvider" android:authorities="app.printit.smoke.probe-files"
      android:exported="false" android:grantUriPermissions="true">
      <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/probe_paths" />
    </provider>
  </application>
</manifest>
""")
(debug / "res/xml/probe_paths.xml").write_text('<paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="probe" path="probe-input/"/></paths>\n')
# Retain the generated identity check with the actual smoke application ID.
template = android / "src/androidTest/java/com/getcapacitor/myapp/ExampleInstrumentedTest.java"
source = template.read_text()
assert source.count('"com.getcapacitor.app"') == 1, "Unexpected generated template"
template.write_text(source.replace('"com.getcapacitor.app"', '"app.printit.smoke"'))
# Only the isolated debug overlay registers the calibration plugin.
activities = list((android / "src/main/java").rglob("MainActivity.java"))
assert len(activities) == 1, "Unexpected generated launch activity"
activity = activities[0]
source = activity.read_text()
assert source.count("public class MainActivity extends BridgeActivity {}") == 1
activity.write_text(source.replace("public class MainActivity extends BridgeActivity {}", """public class MainActivity extends BridgeActivity {
    @Override protected void onCreate(android.os.Bundle state) {
        if(state!=null && android.content.Intent.ACTION_SEND.equals(getIntent().getAction()))setIntent(new android.content.Intent(android.content.Intent.ACTION_MAIN));
        registerPlugin(app.printit.smoke.probe.CalibrationPrintPlugin.class);
        registerPlugin(app.printit.smoke.probe.ImageImportPlugin.class);
        super.onCreate(state);
    }
}"""))
# Register the real Android share target on the generated launch activity.
manifest = android / "src/main/AndroidManifest.xml"
manifest_source = manifest.read_text()
assert manifest_source.count("</activity>") == 1, "Unexpected generated manifest"
assert 'android:launchMode="singleTask"' in manifest_source, "Share delivery needs the existing singleTask entry"
share_filters = """    <intent-filter>
        <action android:name="android.intent.action.SEND" />
        <category android:name="android.intent.category.DEFAULT" />
        <data android:mimeType="image/*" />
    </intent-filter>
    <intent-filter>
        <action android:name="android.intent.action.SEND" />
        <category android:name="android.intent.category.DEFAULT" />
        <data android:mimeType="text/plain" />
    </intent-filter>
"""
manifest.write_text(manifest_source.replace("</activity>",share_filters+"</activity>"))
gradle = android / "build.gradle"
with gradle.open("a") as out:
    out.write("""
android { defaultConfig { testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner" } }
dependencies {
    androidTestImplementation 'androidx.test:runner:1.6.2'
    androidTestImplementation 'androidx.test.ext:junit:1.2.1'
    androidTestImplementation 'androidx.test.uiautomator:uiautomator:2.3.0'
}
""")
