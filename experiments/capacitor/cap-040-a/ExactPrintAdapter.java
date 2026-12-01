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
    private final Bounds bounds;
    private final String filename;
    static final class Bounds {
        final double left,top,right,bottom;
        Bounds(double left,double top,double right,double bottom){
            if(!Double.isFinite(left)||!Double.isFinite(top)||!Double.isFinite(right)||!Double.isFinite(bottom)||left<0||top<0||right>210.000001||bottom>297.000001||left>=right||top>=bottom)throw new IllegalArgumentException("invalid_bounds");
            this.left=left;this.top=top;this.right=right;this.bottom=bottom;
        }
    }
    private static final Bounds CALIBRATION=new Bounds(20,30,170,190);
    ExactPrintAdapter(Context context, byte[] pdf, Executor io) throws IOException {
        this(context,pdf,io,()->{});
    }
    ExactPrintAdapter(Context context, byte[] pdf, Executor io, Runnable finished) throws IOException {
        this(context,pdf,io,finished,CALIBRATION,"print-it-calibration.pdf");
    }
    ExactPrintAdapter(Context context, byte[] pdf, Executor io, Runnable finished, Bounds bounds, String filename) throws IOException {
        this.finished=finished;this.bounds=bounds;this.filename=filename;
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
    // Calibration regression delegates to the same media and occupied-area contract.
    static boolean accepts(PrintAttributes attributes) {return accepts(attributes,CALIBRATION);}
    static boolean accepts(PrintAttributes attributes,Bounds bounds) {
        if (attributes == null || attributes.getMediaSize() == null || attributes.getMinMargins() == null) return false;
        PrintAttributes.MediaSize media = attributes.getMediaSize();
        PrintAttributes.MediaSize a4 = PrintAttributes.MediaSize.ISO_A4;
        if (!media.isPortrait() || media.getWidthMils() != a4.getWidthMils() || media.getHeightMils() != a4.getHeightMils()) return false;
        PrintAttributes.Margins m = attributes.getMinMargins();
        double left = m.getLeftMils() * 0.0254, top = m.getTopMils() * 0.0254;
        double right = m.getRightMils() * 0.0254, bottom = m.getBottomMils() * 0.0254;
        return left >= 0 && top >= 0 && right >= 0 && bottom >= 0
            && left <= bounds.left && top <= bounds.top
            && (media.getWidthMils() * 0.0254 - right) >= bounds.right
            && (media.getHeightMils() * 0.0254 - bottom) >= bounds.bottom;
    }
    static boolean requestsPageZero(PageRange[] pages) {
        return pages != null && Arrays.stream(pages).anyMatch(p -> p != null && p.getStart() == 0);
    }
    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
            CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
        layoutReady = false;
        if (cancel.isCanceled()) { callback.onLayoutCancelled(); return; }
        if (!accepts(newAttributes,bounds)) { callback.onLayoutFailed("Выбери вертикальный лист A4. Если принтер обрезает края, уменьши рисунок."); return; }
        layoutReady = true;
        callback.onLayoutFinished(new PrintDocumentInfo.Builder(filename)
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
                if (!valid) { destination.close(); callback.onWriteFailed("Не получилось подготовить лист."); return; }
                writeTo(pages, destination, cancel);
            } catch (IOException e) {
                if (cancel.isCanceled() || e instanceof InterruptedIOException) callback.onWriteCancelled();
                else callback.onWriteFailed("Не получилось передать лист на печать.");
                return;
            }
            if (cancel.isCanceled()) callback.onWriteCancelled();
            else callback.onWriteFinished(new PageRange[]{new PageRange(0, 0)});
        });
    }
}
