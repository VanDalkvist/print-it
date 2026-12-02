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
        ExactPrintAdapter.Bounds editorBounds=new ExactPrintAdapter.Bounds(5,5,85,65);
        assertTrue(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.ISO_A4,new PrintAttributes.Margins(100,100,100,100)),editorBounds));
        assertFalse(ExactPrintAdapter.accepts(attrs(PrintAttributes.MediaSize.ISO_A4,new PrintAttributes.Margins(300,0,0,0)),editorBounds));
        try{new ExactPrintAdapter.Bounds(Double.NaN,0,1,1);fail("invalid bounds accepted");}catch(IllegalArgumentException expected){}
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
            assertTrue("editor entry unavailable",device.wait(Until.hasObject(By.text("Добавить картинку")),30000));
            inst.runOnMainSync(()->{
                android.webkit.WebView web=((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView();
                web.loadUrl(android.net.Uri.parse(web.getUrl()).buildUpon().clearQuery().appendQueryParameter("calibration","1").build().toString());
            });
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

    // Test-only DocumentsUI driver; select the named real document, never a preview action.
    private static UiObject2 pickerFixture(UiDevice device,String name) {
        UiObject2 item=device.findObject(By.text(name));
        return item!=null?item:device.findObject(By.descStartsWith(name+","));
    }
    private void selectPickerFixture(UiDevice device,String name) throws Exception {
        device.waitForIdle();
        if(pickerFixture(device,name)==null){
            device.wait(Until.hasObject(By.descStartsWith(name+",")),5000);
        }
        if(pickerFixture(device,name)==null){
            capture(device,"editor-picker-initial");
            UiObject2 roots=device.findObject(By.desc("Show roots"));
            if(roots==null)roots=device.findObject(By.desc("Open navigation drawer"));
            assertNotNull("document picker navigation absent",roots);roots.click();
            device.waitForIdle();
            BySelector drawerTitle=By.res("android","title").text("Downloads");
            assertTrue("Downloads drawer title absent",device.wait(Until.hasObject(drawerTitle),10000));
            UiObject2 downloads=device.findObject(drawerTitle);
            assertNotNull("Downloads root absent",downloads);downloads.click();
            device.waitForIdle();
            device.wait(Until.hasObject(By.descStartsWith(name+",")),10000);
        }
        capture(device,"editor-import");
        device.waitForIdle();
        UiObject2 item=pickerFixture(device,name);
        assertNotNull("actual named image fixture absent in picker",item);
        // Grid rows expose the filename as content description and can have a preview overlay
        // at the upper right. Derive a point inside the observed document tile, away from preview.
        android.graphics.Rect bounds=item.getVisibleBounds();
        assertTrue("document tile has no visible area",bounds.width()>0&&bounds.height()>0);
        assertTrue("document selection tap failed",device.click(bounds.left+bounds.width()/4,bounds.top+3*bounds.height()/4));
    }

    private static void assertInitialSize(UiDevice device) {
        assertTrue("decoded asset did not enter editor",device.wait(Until.hasObject(By.text("Рисунок 1")),30000));
        // WebView may expose one text node or several adjacent glyph runs.
        BySelector inspector=By.text("Размер рисунка");
        assertTrue("size inspector absent",device.wait(Until.hasObject(inspector),10000));
        device.waitForIdle();
        UiObject2 size=device.findObject(inspector);
        assertNotNull("size inspector absent",size);
        boolean exact=size.hasObject(By.text("18 × 13,5 см"));
        boolean fragments=size.hasObject(By.text("18")) && size.hasObject(By.text(" × "))
            && size.hasObject(By.text("13,5")) && size.hasObject(By.text(" см"));
        assertTrue("initial physical size differs from 18 × 13,5 см",exact||fragments);
    }
    private void awaitDraftCommit(android.app.Activity activity) throws Exception {
        long deadline=android.os.SystemClock.elapsedRealtime()+20000;
        while(android.os.SystemClock.elapsedRealtime()<deadline){
            java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.atomic.AtomicReference<String> state=new java.util.concurrent.atomic.AtomicReference<>();
            inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().evaluateJavascript(
                "document.querySelector('[data-draft-state]')?.getAttribute('data-draft-state')",
                value->{state.set(value);latch.countDown();}));
            assertTrue("draft state evaluation timeout",latch.await(5,java.util.concurrent.TimeUnit.SECONDS));
            if("\"saved\"".equals(state.get()))return;
            android.os.SystemClock.sleep(100);
        }
        fail("draft transaction never committed");
    }

    private void awaitTrackedPrintState(android.app.Activity activity) throws Exception {
        long deadline=android.os.SystemClock.elapsedRealtime()+30000;
        while(android.os.SystemClock.elapsedRealtime()<deadline){
            java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.atomic.AtomicReference<String> state=new java.util.concurrent.atomic.AtomicReference<>();
            inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().evaluateJavascript(
                "document.querySelector('[data-print-state]')?.getAttribute('data-print-state')",
                value->{state.set(value);latch.countDown();}));
            assertTrue("print state evaluation timeout",latch.await(5,java.util.concurrent.TimeUnit.SECONDS));
            if(java.util.Arrays.asList("\"completed\"","\"canceled\"","\"unknown\"").contains(state.get())){
                android.util.Log.i("PrintItProbe","tracked print terminal "+state.get());return;
            }
            assertNotEquals("print preparation failed","\"failed\"",state.get());
            android.os.SystemClock.sleep(250);
        }
        fail("print job did not return terminal state");
    }

    // Read geometry from the live DOM, inject touch through Android, assert committed product state.
    private double[] resizeGeometry(android.app.Activity activity) throws Exception {
        java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.atomic.AtomicReference<String> value=new java.util.concurrent.atomic.AtomicReference<>();
        int[] origin=new int[2];
        inst.runOnMainSync(()->{
            android.webkit.WebView web=((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView();
            web.getLocationOnScreen(origin);
            web.evaluateJavascript("(()=>{const p=document.querySelector('[data-testid=placement-0]');const c=document.querySelector('[data-testid=resize-handle] circle');if(!p||!c)return null;const r=c.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,devicePixelRatio,Number(p.dataset.w),Number(p.dataset.h)];})()",v->{value.set(v);latch.countDown();});
        });
        assertTrue("resize geometry timeout",latch.await(5,java.util.concurrent.TimeUnit.SECONDS));
        org.json.JSONArray data=new org.json.JSONArray(value.get());
        return new double[]{origin[0]+data.getDouble(0)*data.getDouble(2),origin[1]+data.getDouble(1)*data.getDouble(2),data.getDouble(2),data.getDouble(3),data.getDouble(4)};
    }
    private void assertTouchResize(UiDevice device,android.app.Activity activity) throws Exception {
        awaitDraftCommit(activity);
        double[] before=resizeGeometry(activity);
        capture(device,"editor-resize-before");
        int x=(int)Math.round(before[0]),y=(int)Math.round(before[1]),delta=(int)Math.round(24*before[2]);
        assertTrue("Android inward swipe failed",device.swipe(x,y,x-delta,y-delta,24));
        device.waitForIdle();awaitDraftCommit(activity);
        double[] smaller=resizeGeometry(activity);
        assertTrue("touch did not reduce width",smaller[3]<before[3]-5);
        assertEquals("aspect changed on shrink",before[4]/before[3],smaller[4]/smaller[3],0.001);
        capture(device,"editor-resize-smaller");
        x=(int)Math.round(smaller[0]);y=(int)Math.round(smaller[1]);
        int grow=(int)Math.round(12*smaller[2]);
        assertTrue("Android outward swipe failed",device.swipe(x,y,x+grow,y+grow,24));
        device.waitForIdle();awaitDraftCommit(activity);
        double[] larger=resizeGeometry(activity);
        assertTrue("touch did not increase width",larger[3]>smaller[3]+5);
        assertEquals("aspect changed on growth",before[4]/before[3],larger[4]/larger[3],0.001);
        capture(device,"editor-resize-larger");
        for(int i=0;i<2;i++){
            UiObject2 undo=device.wait(Until.findObject(By.text("Отменить действие")),5000);
            if(undo==null)undo=device.findObject(By.desc("Отменить действие"));
            assertNotNull("undo control missing",undo);
            assertTrue("undo control disabled",undo.isEnabled());undo.click();
            device.waitForIdle();awaitDraftCommit(activity);
            assertEquals("one undo must restore preceding gesture size",i==0?smaller[3]:before[3],resizeGeometry(activity)[3],0.01);
        }
        capture(device,"editor-resize-undone");
    }

    @Test public void editorImportAndSystemSave() throws Exception {
        Intent launch=context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        assertNotNull(launch);
        assertEquals("Распечатай-ка",context.getApplicationInfo().loadLabel(context.getPackageManager()).toString());
        android.app.Activity activity=inst.startActivitySync(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        UiDevice device=UiDevice.getInstance(inst);
        try{
            assertTrue("editor entry unavailable",device.wait(Until.hasObject(By.text("Добавить картинку")),30000));
            UiObject2 pick=device.wait(Until.findObject(By.text("Добавить картинку")),20000);
            capture(device,"editor-entry");
            assertNotNull("editor import button absent",pick);pick.click();
            selectPickerFixture(device,"print-it-pattern.png");
            assertInitialSize(device);
            assertTouchResize(device,activity);
            capture(device,"editor-sheet");
            awaitDraftCommit(activity);
            inst.runOnMainSync(activity::finish);
            inst.waitForIdleSync();
            activity=inst.startActivitySync(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            assertInitialSize(device);
            capture(device,"editor-restored");
            UiObject2 print=device.wait(Until.findObject(By.text("Распечатать")),10000);
            assertNotNull("editor print action absent",print);print.click();
            savePdf(device,"editor","print-it-editor.pdf");
            awaitTrackedPrintState(activity);
            capture(device,"editor-return");
        }finally{
            capture(device,"editor-final");device.pressBack();inst.runOnMainSync(activity::finish);
        }
    }

    // Fixture isolation only: clear the real local draft transaction, then reload.
    // The share delivery itself still uses Android intents and asserts the live editor.
    private void resetShareFixture(UiDevice device,android.app.Activity activity) throws Exception {
        java.util.concurrent.CountDownLatch started=new java.util.concurrent.CountDownLatch(1);
        inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().evaluateJavascript(
            "window.__shareFixtureReset='pending'; indexedDB.deleteDatabase('print-it-draft').onsuccess=()=>{window.__shareFixtureReset='done'}; 'started'",
            value->started.countDown()));
        assertTrue("fixture reset evaluation timeout",started.await(5,java.util.concurrent.TimeUnit.SECONDS));
        long deadline=android.os.SystemClock.elapsedRealtime()+15000;
        boolean cleared=false;
        while(android.os.SystemClock.elapsedRealtime()<deadline){
            java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.atomic.AtomicReference<String> state=new java.util.concurrent.atomic.AtomicReference<>();
            inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().evaluateJavascript(
                "window.__shareFixtureReset",v->{state.set(v);latch.countDown();}));
            assertTrue(latch.await(5,java.util.concurrent.TimeUnit.SECONDS));
            if("\"done\"".equals(state.get())){cleared=true;break;}
            android.os.SystemClock.sleep(100);
        }
        assertTrue("fixture database deletion did not complete",cleared);
        inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().reload());
        assertTrue("empty editor did not return",device.wait(Until.hasObject(By.text("Добавить картинку")),20000));
        // Await actual empty DOM after reload, not the previous frame.
        deadline=android.os.SystemClock.elapsedRealtime()+20000;
        while(android.os.SystemClock.elapsedRealtime()<deadline){
            java.util.concurrent.CountDownLatch latch=new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.atomic.AtomicReference<String> state=new java.util.concurrent.atomic.AtomicReference<>();
            inst.runOnMainSync(()->((com.getcapacitor.BridgeActivity)activity).getBridge().getWebView().evaluateJavascript(
                "document.querySelector('.print-shell')!==null && document.querySelectorAll('.print-placement').length===0 && document.querySelector('.print-submit')?.disabled===true",
                v->{state.set(v);latch.countDown();}));
            assertTrue(latch.await(5,java.util.concurrent.TimeUnit.SECONDS));
            if("true".equals(state.get()))return;
            android.os.SystemClock.sleep(100);
        }
        fail("fixture reset did not yield empty editor");
    }
    private Intent sharedImage(String file,String type) throws IOException {
        File dir=new File(context.getCacheDir(),"probe-input");
        if(!dir.isDirectory()&&!dir.mkdir())throw new IOException("fixture directory");
        File target=new File(dir,file);
        try(InputStream in=context.getAssets().open(file);OutputStream out=new FileOutputStream(target)){in.transferTo(out);}
        android.net.Uri uri=androidx.core.content.FileProvider.getUriForFile(context,context.getPackageName()+".probe-files",target);
        Intent intent=new Intent(Intent.ACTION_SEND).setType(type).setPackage(context.getPackageName())
            .putExtra(Intent.EXTRA_STREAM,uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.setClipData(android.content.ClipData.newRawUri("fixture",uri));
        return intent;
    }
    private android.graphics.Rect[] dockBounds(UiDevice device) {
        String[] labels={"Отменить действие","Удалить картинку","Уменьшить на 1 см","Увеличить на 1 см","Добавить картинку","Распечатать"};
        android.graphics.Rect[] bounds=new android.graphics.Rect[labels.length];
        device.waitForIdle();
        for(int i=0;i<labels.length;i++){
            UiObject2 button=device.findObject(By.text(labels[i]));
            if(button==null)button=device.findObject(By.desc(labels[i]));
            assertNotNull("dock action absent: "+labels[i],button);
            bounds[i]=button.getVisibleBounds();
        }
        return bounds;
    }
    private void assertStableDock(android.graphics.Rect[] expected,UiDevice device) {
        android.graphics.Rect[] actual=dockBounds(device);
        for(int i=0;i<expected.length;i++){
            android.graphics.Rect a=expected[i],b=actual[i];
            assertTrue("dock action shifted: "+i+" "+a+" -> "+b,
                Math.abs(a.left-b.left)<=1&&Math.abs(a.top-b.top)<=1&&Math.abs(a.right-b.right)<=1&&Math.abs(a.bottom-b.bottom)<=1);
        }
    }
    @Test public void sharedImageColdAndWarm() throws Exception {
        Intent launch=context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        assertNotNull(launch);
        UiDevice device=UiDevice.getInstance(inst);
        android.app.Activity initial=inst.startActivitySync(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        assertTrue("editor unavailable",device.wait(Until.hasObject(By.pkg(context.getPackageName())),20000));
        device.wait(Until.hasObject(By.text("Добавить картинку")),5000);
        resetShareFixture(device,initial);
        inst.runOnMainSync(initial::finish);inst.waitForIdleSync();
        Intent cold=sharedImage("input-probe.png","image/png");
        assertNotNull("ACTION_SEND is not a registered target",cold.resolveActivity(context.getPackageManager()));
        cold.setComponent(launch.getComponent());
        android.app.Activity activity=inst.startActivitySync(cold);
        try{
            assertInitialSize(device);capture(device,"share-cold");
            awaitDraftCommit(activity);
            context.startActivity(sharedImage("oriented-probe.jpg","image/jpeg"));
            assertTrue("warm share did not add second drawing",device.wait(Until.hasObject(By.desc("Рисунок 2")),30000)
                ||device.wait(Until.hasObject(By.text("Рисунок 2")),10000));
            capture(device,"share-warm");awaitDraftCommit(activity);
            android.graphics.Rect[] stableDock=dockBounds(device);
            context.startActivity(sharedImage("input-probe.png","image/png"));
            assertTrue("full sheet did not reject incoming image",device.wait(Until.hasObject(By.text("На листе уже два рисунка.")),20000));
            capture(device,"share-full");assertStableDock(stableDock,device);
            Intent link=new Intent(Intent.ACTION_SEND).setType("text/plain").setPackage(context.getPackageName())
                .putExtra(Intent.EXTRA_TEXT,"https://example.invalid").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            context.startActivity(link);
            assertTrue("link recovery not shown",device.wait(Until.hasObject(By.text("Сохрани картинку и добавь её с устройства.")),20000));
            capture(device,"share-link");assertStableDock(stableDock,device);
            resetShareFixture(device,activity);
        }finally{inst.runOnMainSync(activity::finish);}
    }
}
