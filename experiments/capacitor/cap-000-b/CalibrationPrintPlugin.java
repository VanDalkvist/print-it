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

/** Debug candidate: one print gateway, shared calibration and editor dialog lifecycle. */
@CapacitorPlugin(name="CalibrationPrint")
public final class CalibrationPrintPlugin extends Plugin {
    private static final int LIMIT=64*1024;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private PluginCall active;
    private boolean destroyed;

    @PluginMethod
    public void open(PluginCall call) {
        decodeAndOpen(call,new ExactPrintAdapter.Bounds(20,30,170,190),LIMIT,true);
    }
    @PluginMethod public void openDocument(PluginCall call) {
        JSObject bounds=call.getObject("bounds");
        if(bounds==null){call.reject("Missing occupied area");return;}
        try{
            decodeAndOpen(call,new ExactPrintAdapter.Bounds(bounds.optDouble("left"),bounds.optDouble("top"),bounds.optDouble("right"),bounds.optDouble("bottom")),PdfCopy.LIMIT,false);
        }catch(IllegalArgumentException e){call.reject("Invalid occupied area");}
    }
    private void decodeAndOpen(PluginCall call,ExactPrintAdapter.Bounds bounds,int max,boolean calibration) {
        String encoded=call.getString("pdfBase64");
        if(encoded==null||encoded.isEmpty()||encoded.length()>4*((max+2)/3)) {
            call.reject("Invalid calibration PDF size");return;
        }
        final byte[] pdf;
        try { pdf=Base64.decode(encoded,Base64.NO_WRAP); }
        catch(IllegalArgumentException e){call.reject("Invalid calibration PDF encoding");return;}
        if(pdf.length==0||pdf.length>max){call.reject("Invalid calibration PDF size");return;}
        if(getActivity()==null){call.reject("Activity unavailable");return;}
        getActivity().runOnUiThread(()->openOnUi(call,pdf,bounds,calibration));
    }
    private void openOnUi(PluginCall call,byte[] pdf,ExactPrintAdapter.Bounds bounds,boolean calibration) {
        if(destroyed||getActivity().isFinishing()){call.reject("Activity unavailable");return;}
        if(active!=null){call.reject("Print dialog busy");return;}
        active=call;
        final android.app.Activity activity=getActivity();
        try {
            io.execute(()->{
                try{
                    String filename=calibration?"print-it-calibration.pdf":"print-it-editor.pdf";
                    ExactPrintAdapter adapter=new ExactPrintAdapter(activity.getApplicationContext(),pdf,io,
                        ()->activity.runOnUiThread(()->finish(call)),bounds,filename);
                    if(calibration){try(OutputStream out=activity.openFileOutput("bridge-source.pdf",Context.MODE_PRIVATE)){out.write(pdf);}}
                    activity.runOnUiThread(()->launchPrepared(call,activity,adapter,calibration));
                }catch(IOException|RuntimeException e){
                    activity.runOnUiThread(()->failActive(call));
                }
            });
        }catch(RuntimeException e){failActive(call);}
    }
    private void failActive(PluginCall call){
        if(active==call){active=null;call.reject("Unable to open print dialog");}
    }
    private void launchPrepared(PluginCall call,android.app.Activity activity,ExactPrintAdapter adapter,boolean calibration){
        if(destroyed||active!=call||activity.isFinishing()||activity.isDestroyed()){failActive(call);return;}
        try{
            PrintManager manager=(PrintManager)activity.getSystemService(Context.PRINT_SERVICE);
            if(manager==null)throw new IOException("print_service");
            PrintJob job=manager.print(calibration?"print-it-bridge":"print-it-editor",adapter,new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .setResolution(new PrintAttributes.Resolution("probe","probe",300,300)).build());
            if(job==null)throw new IOException("print_job");
        }catch(IOException|RuntimeException e){failActive(call);}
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
