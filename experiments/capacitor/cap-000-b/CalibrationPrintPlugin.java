package app.printit.smoke.probe;

import android.content.Context;
import android.print.*;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Debug-only fixed calibration experiment; no external source or production print claim. */
@CapacitorPlugin(name="CalibrationPrint")
public final class CalibrationPrintPlugin extends Plugin {
    private static final int LIMIT=64*1024;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private PluginCall active;
    private boolean destroyed;

    @PluginMethod
    public void open(PluginCall call) {
        String encoded=call.getString("pdfBase64");
        if(encoded==null||encoded.isEmpty()||encoded.length()>4*((LIMIT+2)/3)) {
            call.reject("Invalid calibration PDF size");return;
        }
        final byte[] pdf;
        try { pdf=Base64.decode(encoded,Base64.NO_WRAP); }
        catch(IllegalArgumentException e){call.reject("Invalid calibration PDF encoding");return;}
        if(pdf.length==0||pdf.length>LIMIT){call.reject("Invalid calibration PDF size");return;}
        getActivity().runOnUiThread(()->openOnUi(call,pdf));
    }
    private void openOnUi(PluginCall call,byte[] pdf) {
        if(destroyed||getActivity().isFinishing()){call.reject("Activity unavailable");return;}
        if(active!=null){call.reject("Print dialog busy");return;}
        active=call;
        try {
            ExactPrintAdapter adapter=new ExactPrintAdapter(getActivity(),pdf,io,
                ()->getActivity().runOnUiThread(()->finish(call)));
            PrintManager manager=(PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
            if(manager==null)throw new IOException("print_service");
            // Synthetic evidence: preserve the real WebView-produced bytes for independent rasterization.
            try(OutputStream out=getActivity().openFileOutput("bridge-source.pdf",Context.MODE_PRIVATE)){out.write(pdf);}
            PrintJob job=manager.print("print-it-bridge",adapter,new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .setResolution(new PrintAttributes.Resolution("probe","probe",300,300)).build());
            if(job==null)throw new IOException("print_job");
        } catch(IOException|RuntimeException e) {
            if(active==call){active=null;call.reject("Unable to open calibration print dialog");}
        }
    }
    private void finish(PluginCall call) {
        if(active!=call||destroyed)return;
        active=null;
        JSObject result=new JSObject();
        result.put("status","dialog_closed");
        call.resolve(result);
    }
    @Override protected void handleOnDestroy(){
        destroyed=true;active=null;io.shutdown();
    }
}
