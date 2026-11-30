package app.printit.smoke.probe;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import androidx.core.content.FileProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class ImageProbeTest {
    private final Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
    private Intent share(String file, String type) throws IOException {
        File dir = new File(context.getCacheDir(),"probe-input");
        if (!dir.isDirectory()&&!dir.mkdir()) throw new IOException("fixture_dir");
        File f=new File(dir,file);
        try (InputStream in=context.getAssets().open(file); OutputStream out=new FileOutputStream(f)) { in.transferTo(out); }
        Uri uri=FileProvider.getUriForFile(context,context.getPackageName()+".probe-files",f);
        return new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }
    @Test public void realContentResolverAndExifOrientation() throws Exception {
        Bitmap png=ImageIntake.decode(context.getContentResolver(),share("input-probe.png","image/png"),()->false);
        try { assertEquals(8,png.getWidth()); assertEquals(6,png.getHeight()); } finally { png.recycle(); }
        Bitmap jpeg=ImageIntake.decode(context.getContentResolver(),share("oriented-probe.jpg","image/jpeg"),()->false);
        try { assertEquals(6,jpeg.getWidth()); assertEquals(8,jpeg.getHeight()); } finally { jpeg.recycle(); }
        Bitmap large=ImageIntake.decode(context.getContentResolver(),share("wide-probe.png","image/png"),()->false);
        try { assertEquals(3500,large.getWidth()); assertEquals(7,large.getHeight()); } finally { large.recycle(); }
    }
    @Test public void rejectedUriLinkAndInvalidImage() throws Exception {
        try { ImageIntake.decode(context.getContentResolver(),new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,"https://example.invalid"),()->false); fail(); }
        catch (ImageIntake.LinkOnly expected) {}
        try { ImageIntake.decode(context.getContentResolver(),new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM,Uri.parse("file:///not-a-fixture")),()->false); fail(); }
        catch (IOException expected) { assertEquals("content_uri_required",expected.getMessage()); }
        try { ImageIntake.decode(context.getContentResolver(),share("broken-probe.png","image/png"),()->false); fail(); }
        catch (IOException|IllegalArgumentException expected) {}
        try { ImageIntake.decode(context.getContentResolver(),share("input-probe.png","image/png"),()->true); fail(); }
        catch (InterruptedIOException expected) {}
        File large = new File(context.getCacheDir(),"probe-input/oversize.png");
        try (RandomAccessFile out=new RandomAccessFile(large,"rw")) { out.setLength(BoundedImageInput.LIMIT+1L); }
        Uri uri=FileProvider.getUriForFile(context,context.getPackageName()+".probe-files",large);
        try { ImageIntake.decode(context.getContentResolver(),new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM,uri),()->false); fail(); }
        catch (IOException expected) { assertEquals("image_size_or_stream",expected.getMessage()); }
    }
}
