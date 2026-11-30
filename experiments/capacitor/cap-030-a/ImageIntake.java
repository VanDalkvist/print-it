package app.printit.smoke.probe;

import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.net.Uri;
import java.io.*;
import java.nio.ByteBuffer;
import java.util.function.BooleanSupplier;

final class ImageIntake {
    // Link-only shares produce a typed outcome; never fetch the URL.
    static final class LinkOnly extends IOException {}
    static Bitmap decode(ContentResolver resolver, Intent intent, BooleanSupplier cancelled) throws IOException {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) throw new IOException("unsupported_intent");
        if ("text/plain".equals(intent.getType())) throw new LinkOnly();
        if (intent.getType()==null || !intent.getType().startsWith("image/")) throw new IOException("unsupported_mime");
        Uri uri = android.os.Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class) : intent.getParcelableExtra(Intent.EXTRA_STREAM);
        return decodeUri(resolver,uri,cancelled);
    }
    static Bitmap decodeUri(ContentResolver resolver, Uri uri, BooleanSupplier cancelled) throws IOException {
        if (uri==null || !"content".equals(uri.getScheme())) throw new IOException("content_uri_required");
        byte[] encoded;
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in==null) throw new IOException("missing_stream");
            encoded = BoundedImageInput.read(in,cancelled);
        } catch (SecurityException e) { throw new IOException("uri_denied",e); }
        Bitmap bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(encoded)), (decoder,info,source) -> {
            String mime = info.getMimeType();
            if (!("image/png".equals(mime)||"image/jpeg".equals(mime)) || info.isAnimated()) throw new IllegalArgumentException("unsupported_image");
            int w=info.getSize().getWidth(), h=info.getSize().getHeight();
            if (w<1||h<1) throw new IllegalArgumentException("invalid_dimensions");
            double scale=Math.min(1,3500.0/Math.max(w,h));
            decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            decoder.setTargetSize(Math.max(1,(int)Math.floor(w*scale)),Math.max(1,(int)Math.floor(h*scale)));
            decoder.setOnPartialImageListener(error->false);
        });
        if (cancelled.getAsBoolean()) { bitmap.recycle(); throw new InterruptedIOException("cancelled"); }
        return bitmap;
    }
}
