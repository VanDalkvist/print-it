import java.io.*;
import java.util.function.BooleanSupplier;

/** Candidate for one-page Android onWrite: caller owns destination and outcome callback. */
final class PdfCopy {
    static final int LIMIT = 32 * 1024 * 1024;
    private final byte[] bytes;
    PdfCopy(byte[] pdf) {
        if (pdf == null || pdf.length == 0 || pdf.length > LIMIT) throw new IllegalArgumentException("pdf_size");
        bytes = pdf.clone();
    }
    void write(OutputStream out, BooleanSupplier cancelled) throws IOException {
        for (int offset = 0; offset < bytes.length;) {
            check(cancelled);
            int count = Math.min(8192, bytes.length - offset);
            out.write(bytes, offset, count);
            offset += count;
        }
        check(cancelled);
        out.flush();
        check(cancelled);
    }
    private static void check(BooleanSupplier cancelled) throws InterruptedIOException {
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("cancelled");
    }
}
