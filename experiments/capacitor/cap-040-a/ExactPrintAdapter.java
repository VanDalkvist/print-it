package app.printit.smoke.probe;

import android.content.Context;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.*;
import java.io.*;
import java.util.Arrays;
import java.util.concurrent.Executor;

final class ExactPrintAdapter extends PrintDocumentAdapter {
    private final PdfCopy copy;
    private final Executor io;
    private boolean layoutReady;
    private final Runnable finished;
    ExactPrintAdapter(Context context, byte[] pdf, Executor io) throws IOException {
        this(context,pdf,io,()->{});
    }
    ExactPrintAdapter(Context context, byte[] pdf, Executor io, Runnable finished) throws IOException {
        this.finished=finished;
        copy = new PdfCopy(pdf);
        File tmp = File.createTempFile("print-probe-", ".pdf", context.getCacheDir());
        try {
            try (OutputStream out = new FileOutputStream(tmp)) { out.write(pdf); }
            try (PdfRenderer renderer = new PdfRenderer(ParcelFileDescriptor.open(tmp, ParcelFileDescriptor.MODE_READ_ONLY))) {
                if (renderer.getPageCount() != 1) throw new IOException("page_count");
                try (PdfRenderer.Page page = renderer.openPage(0)) {
                    if (Math.abs(page.getWidth() - 210 * 72.0 / 25.4) > 1
                        || Math.abs(page.getHeight() - 297 * 72.0 / 25.4) > 1) throw new IOException("page_geometry");
                }
            }
        } finally { if (!tmp.delete()) tmp.deleteOnExit(); }
        this.io = io;
    }
    @Override public void onFinish() { finished.run(); }
    // Fixed synthetic calibration rectangles: [20,30,100,90], [110,110,170,190] mm.
    // This experiment never accepts arbitrary external occupied bounds.
    static boolean accepts(PrintAttributes attributes) {
        if (attributes == null || attributes.getMediaSize() == null || attributes.getMinMargins() == null) return false;
        PrintAttributes.MediaSize media = attributes.getMediaSize();
        PrintAttributes.MediaSize a4 = PrintAttributes.MediaSize.ISO_A4;
        if (!media.isPortrait() || media.getWidthMils() != a4.getWidthMils() || media.getHeightMils() != a4.getHeightMils()) return false;
        PrintAttributes.Margins m = attributes.getMinMargins();
        double left = m.getLeftMils() * 0.0254, top = m.getTopMils() * 0.0254;
        double right = m.getRightMils() * 0.0254, bottom = m.getBottomMils() * 0.0254;
        return left >= 0 && top >= 0 && right >= 0 && bottom >= 0
            && left <= 20 && top <= 30
            && (media.getWidthMils() * 0.0254 - right) >= 170
            && (media.getHeightMils() * 0.0254 - bottom) >= 190;
    }
    static boolean requestsPageZero(PageRange[] pages) {
        return pages != null && Arrays.stream(pages).anyMatch(p -> p != null && p.getStart() == 0);
    }
    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
            CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
        layoutReady = false;
        if (cancel.isCanceled()) { callback.onLayoutCancelled(); return; }
        if (!accepts(newAttributes)) { callback.onLayoutFailed("Choose A4 portrait with sufficient printable area"); return; }
        layoutReady = true;
        callback.onLayoutFinished(new PrintDocumentInfo.Builder("print-it-calibration.pdf")
            .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(1).build(), true);
    }
    // Caller transfers ownership of the destination. Closing precedes any terminal callback.
    void writeTo(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel) throws IOException {
        try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(destination)) {
            if (cancel.isCanceled()) throw new InterruptedIOException("cancelled");
            if (!requestsPageZero(pages)) throw new IOException("page_range");
            copy.write(out, cancel::isCanceled);
        }
    }
    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
            CancellationSignal cancel, WriteResultCallback callback) {
        final boolean valid = layoutReady;
        io.execute(() -> {
            try {
                if (!valid) { destination.close(); callback.onWriteFailed("Layout unavailable"); return; }
                writeTo(pages, destination, cancel);
            } catch (IOException e) {
                if (cancel.isCanceled() || e instanceof InterruptedIOException) callback.onWriteCancelled();
                else callback.onWriteFailed("PDF write failed");
                return;
            }
            if (cancel.isCanceled()) callback.onWriteCancelled();
            else callback.onWriteFinished(new PageRange[]{new PageRange(0, 0)});
        });
    }
}
