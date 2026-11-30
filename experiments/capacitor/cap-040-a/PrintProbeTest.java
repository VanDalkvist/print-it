package app.printit.smoke.probe;

import android.app.Instrumentation;
import android.content.Context;
import android.content.Intent;
import android.graphics.pdf.PdfRenderer;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.*;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.*;
import java.nio.file.Files;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class PrintProbeTest {
    private final Instrumentation inst = InstrumentationRegistry.getInstrumentation();
    private final Context context = inst.getTargetContext();
    private byte[] pdf() throws IOException {
        try (InputStream in = context.getAssets().open("calibration-probe.pdf")) { return in.readAllBytes(); }
    }
    private static PrintAttributes attrs(PrintAttributes.MediaSize size, PrintAttributes.Margins margins) {
        return new PrintAttributes.Builder().setMediaSize(size).setMinMargins(margins).build();
    }
    @Test public void mediaAndActualParcelFileDescriptor() throws Exception {
        byte[] bytes = pdf();
        ExactPrintAdapter adapter = new ExactPrintAdapter(context, bytes, Runnable::run);
        assertTrue(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.ISO_A4, new PrintAttributes.Margins(100,200,300,400))));
        assertFalse(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.NA_LETTER, PrintAttributes.Margins.NO_MARGINS)));
        assertFalse(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.ISO_A4.asLandscape(), PrintAttributes.Margins.NO_MARGINS)));
        assertFalse(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.ISO_A4, new PrintAttributes.Margins(900,0,0,0))));
        File dst = new File(context.getFilesDir(),"adapter.pdf");
        for (int i=0; i<2; i++) {
            adapter.writeTo(new PageRange[]{PageRange.ALL_PAGES}, ParcelFileDescriptor.open(dst,
                ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_WRITE_ONLY), new CancellationSignal());
            assertArrayEquals(bytes, Files.readAllBytes(dst.toPath()));
        }
        try (PdfRenderer rendered = new PdfRenderer(ParcelFileDescriptor.open(dst, ParcelFileDescriptor.MODE_READ_ONLY))) {
            assertEquals(1, rendered.getPageCount());
            try (PdfRenderer.Page page = rendered.openPage(0)) {
                assertTrue(Math.abs(page.getWidth()-595.276)<1); assertTrue(Math.abs(page.getHeight()-841.89)<1);
            }
        }
        File rejected = new File(context.getCacheDir(),"rejected.pdf");
        CancellationSignal cancelled = new CancellationSignal(); cancelled.cancel();
        try {
            adapter.writeTo(new PageRange[]{PageRange.ALL_PAGES}, ParcelFileDescriptor.open(rejected,
                ParcelFileDescriptor.MODE_CREATE|ParcelFileDescriptor.MODE_TRUNCATE|ParcelFileDescriptor.MODE_WRITE_ONLY), cancelled);
            fail("cancelled write succeeded");
        } catch (InterruptedIOException expected) { assertEquals(0, rejected.length()); }
        try {
            adapter.writeTo(new PageRange[]{new PageRange(1,1)}, ParcelFileDescriptor.open(rejected,
                ParcelFileDescriptor.MODE_CREATE|ParcelFileDescriptor.MODE_TRUNCATE|ParcelFileDescriptor.MODE_WRITE_ONLY), new CancellationSignal());
            fail("unexpected page succeeded");
        } catch (IOException expected) { assertEquals(0, rejected.length()); }
    }
    private void capture(UiDevice device,String stage) throws IOException {
        device.takeScreenshot(new File(context.getFilesDir(),stage+".png"));
        device.dumpWindowHierarchy(new File(context.getFilesDir(),stage+".xml"));
    }
    @Test public void systemSaveAsPdf() throws Exception {
        byte[] bytes = pdf();
        ProbeActivity activity = (ProbeActivity) inst.startActivitySync(new Intent(context, ProbeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        UiDevice device = UiDevice.getInstance(inst);
        try {
            AtomicReference<Throwable> error = new AtomicReference<>();
            inst.runOnMainSync(() -> { try { activity.openPrint(bytes); } catch (Throwable e) { error.set(e); } });
            if (error.get()!=null) throw new AssertionError(error.get());
            savePdf(device,"print","print-it-calibration.pdf");
        } finally {
            capture(device,"print-final");
            device.pressBack(); inst.runOnMainSync(activity::finish);
        }
    }
    private void savePdf(UiDevice device,String prefix,String filenameValue) throws IOException {
            assertTrue("system print spooler absent", device.wait(Until.hasObject(By.pkg("com.android.printspooler")), 20000));
            capture(device,prefix+"-open");
            // AOSP Android 15 exposes the selected PDF destination through the
            // print button's content description; the spinner label may be hidden.
            BySelector pdfButton = By.res("com.android.printspooler","print_button").desc("Save to PDF");
            UiObject2 save = device.wait(Until.findObject(pdfButton),5000);
            if (save==null) {
                UiObject2 spinner = device.wait(Until.findObject(By.res("com.android.printspooler","destination_spinner")),10000);
                assertNotNull("destination spinner absent",spinner);
                spinner.click();
                capture(device,prefix+"-destinations");
                UiObject2 printer = device.wait(Until.findObject(By.text(java.util.regex.Pattern.compile("(?i)^save as pdf$"))),15000);
                assertNotNull("Save as PDF destination absent",printer);
                printer.click();
                save = device.wait(Until.findObject(pdfButton),20000);
            }
            assertNotNull("PDF-specific save button absent",save);
            assertTrue("PDF save button never enabled",save.wait(Until.enabled(true),20000));
            capture(device,prefix+"-ready");
            save.click();
            UiObject2 filename = device.wait(Until.findObject(By.clazz("android.widget.EditText")),15000);
            assertNotNull("system file picker absent",filename);
            filename.setText(filenameValue);
            capture(device,prefix+"-picker");
            UiObject2 confirm = device.wait(Until.findObject(By.text("Save")),10000);
            if (confirm==null) confirm=device.findObject(By.text("SAVE"));
            assertNotNull("system file picker Save absent",confirm); confirm.click();
            assertTrue("file picker did not close",device.wait(Until.hasObject(By.pkg(context.getPackageName())),20000)
                || device.wait(Until.hasObject(By.pkg("com.android.printspooler")),5000));
    }

    @Test public void webViewButtonSavesActualPdf() throws Exception {
        Intent launch=context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        assertNotNull("Capacitor launch activity absent",launch);
        android.app.Activity activity=inst.startActivitySync(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        UiDevice device=UiDevice.getInstance(inst);
        try {
            UiObject2 button=device.wait(Until.findObject(By.text("Печать тестового PDF")),30000);
            assertNotNull("actual native WebView print button absent",button);
            capture(device,"bridge-web");
            button.click();
            savePdf(device,"bridge","print-it-bridge.pdf");
            assertTrue("bridge completion not visible",
                device.wait(Until.hasObject(By.text("Диалог печати закрыт.")),20000));
            capture(device,"bridge-return");
        } finally {
            capture(device,"bridge-final");
            device.pressBack();inst.runOnMainSync(activity::finish);
        }
    }
}
