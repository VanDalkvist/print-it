import java.io.*;
import java.util.function.BooleanSupplier;

/** Encoded stream limit before decoding; caller owns the content URI stream. */
final class BoundedImageInput {
    static final int LIMIT = 20 * 1024 * 1024;
    static byte[] read(InputStream in, BooleanSupplier cancelled) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        while (true) {
            check(cancelled);
            int count = in.read(buffer, 0, Math.min(buffer.length, LIMIT - bytes.size() + 1));
            if (count == -1) break;
            if (count <= 0 || count > LIMIT - bytes.size()) throw new IOException("image_size_or_stream");
            bytes.write(buffer, 0, count);
        }
        check(cancelled);
        if (bytes.size() == 0) throw new IOException("empty_image");
        return bytes.toByteArray();
    }
    private static void check(BooleanSupplier cancelled) throws InterruptedIOException {
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("cancelled");
    }
}
