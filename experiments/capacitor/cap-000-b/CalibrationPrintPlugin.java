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
    private PrintJob trackedJob;
    private String trackedToken;
    private boolean activeCalibration;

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
        active=call;activeCalibration=calibration;
        final android.app.Activity activity=getActivity();
        try {
            io.execute(()->{
                try{
                    String filename=calibration?"print-it-calibration.pdf":"Распечатай-ка.pdf";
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
            if(!calibration){
                for(PrintJob existing:manager.getPrintJobs()){
                    int state=existing.getInfo().getState();
                    if(state==PrintJobInfo.STATE_QUEUED||state==PrintJobInfo.STATE_STARTED||state==PrintJobInfo.STATE_BLOCKED)
                        throw new IOException("existing_print_job");
                }
            }
            PrintJob job=manager.print(calibration?"Проверка печати":"Распечатай-ка",adapter,new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .setResolution(new PrintAttributes.Resolution("300dpi","300 точек на дюйм",300,300)).build());
            if(job==null)throw new IOException("print_job");
            if(!calibration){trackedJob=job;trackedToken=java.util.UUID.randomUUID().toString();}
        }catch(IOException|RuntimeException e){failActive(call);}
    }
    private void finish(PluginCall call) {
        if(active!=call||destroyed)return;
        active=null;
        JSObject result=new JSObject();
        result.put("status","dialog_closed");
        if(!activeCalibration&&trackedToken!=null)result.put("jobId",trackedToken);
        call.resolve(result);
    }
    @PluginMethod public void jobStatus(PluginCall call){
        android.app.Activity activity=getActivity();
        if(activity==null){call.reject("Activity unavailable");return;}
        activity.runOnUiThread(()->{
            String state="unknown";
            try{
                if(!destroyed&&trackedJob!=null&&trackedToken!=null&&trackedToken.equals(call.getString("jobId"))){
                    PrintJobInfo info=trackedJob.getInfo();
                    if(info!=null)switch(info.getState()){
                        case PrintJobInfo.STATE_CREATED:state="created";break;
                        case PrintJobInfo.STATE_QUEUED:state="queued";break;
                        case PrintJobInfo.STATE_STARTED:state="started";break;
                        case PrintJobInfo.STATE_BLOCKED:state="blocked";break;
                        case PrintJobInfo.STATE_COMPLETED:state="completed";break;
                        case PrintJobInfo.STATE_FAILED:state="failed";break;
                        case PrintJobInfo.STATE_CANCELED:state="canceled";break;
                    }
                }
            }catch(RuntimeException ignored){}
            JSObject result=new JSObject();result.put("state",state);call.resolve(result);
        });
    }
    @Override protected void handleOnDestroy(){
        destroyed=true;active=null;io.shutdown();
    }
}
