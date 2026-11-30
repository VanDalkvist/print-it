package app.printit.smoke.probe;

import android.app.Activity;
import android.os.Bundle;
import android.print.*;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class ProbeActivity extends Activity {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    @Override public void onCreate(Bundle state) { super.onCreate(state); }
    PrintJob openPrint(byte[] pdf) throws IOException {
        PrintManager manager = (PrintManager)getSystemService(PRINT_SERVICE);
        if (manager == null) throw new IOException("print_service");
        return manager.print("print-it-calibration", new ExactPrintAdapter(this, pdf, io),
            new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .setResolution(new PrintAttributes.Resolution("probe","probe",300,300)).build());
    }
    @Override protected void onDestroy() { io.shutdown(); super.onDestroy(); }
}
