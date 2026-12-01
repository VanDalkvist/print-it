package app.printit.smoke.probe;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/** Candidate adapter: user-selected URI, bounded decode, normalized pixels. */
@CapacitorPlugin(name="ImageImport")
public final class ImageImportPlugin extends Plugin {
    private static final int LIMIT=20*1024*1024;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy=new AtomicBoolean();
    private volatile boolean destroyed;
    private final AtomicReference<Intent> incoming=new AtomicReference<>();
    private final AtomicBoolean overflow=new AtomicBoolean();

    @Override protected void handleOnNewIntent(Intent intent){
        if(destroyed||intent==null||!Intent.ACTION_SEND.equals(intent.getAction()))return;
        // BridgeActivity 8.6.3 forwards initial and warm intents through this hook.
        // Keep at most one unconsumed intent and never retain image bytes here.
        if(!incoming.compareAndSet(null,new Intent(intent)))overflow.set(true);
        if(getActivity().getIntent()==intent)getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        execute(()->notifyListeners("shareAvailable",new JSObject()));
    }
    private static JSObject outcome(String status){JSObject response=new JSObject();response.put("status",status);return response;}
    @PluginMethod public void takeShared(PluginCall call){
        if(destroyed){call.reject("Image import unavailable");return;}
        Intent intent=incoming.getAndSet(null);
        if(intent==null){call.resolve(outcome(overflow.getAndSet(false)?"overflow":"none"));return;}
        if("text/plain".equals(intent.getType())){call.resolve(outcome("link"));signalOverflow();return;}
        if(!Boolean.TRUE.equals(call.getBoolean("accept"))){call.resolve(outcome("full"));signalOverflow();return;}
        if(!busy.compareAndSet(false,true)){call.resolve(outcome("overflow"));signalOverflow();return;}
        try{io.execute(()->decode(call,()->ImageIntake.decode(getContext().getContentResolver(),intent,()->destroyed)));}
        catch(RuntimeException e){busy.set(false);call.reject("Image decoder unavailable");signalOverflow();}
    }
    private void signalOverflow(){if(overflow.get()||incoming.get()!=null)execute(()->notifyListeners("shareAvailable",new JSObject()));}
    @FunctionalInterface private interface Decoder {Bitmap decode() throws IOException;}
    @PluginMethod public void pick(PluginCall call) {
        if(destroyed||!busy.compareAndSet(false,true)){call.reject("Image picker unavailable");return;}
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/png","image/jpeg"})
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try{startActivityForResult(call,intent,"picked");}
        catch(RuntimeException e){busy.set(false);call.reject("Unable to open image picker");}
    }
    @ActivityCallback private void picked(PluginCall call,ActivityResult result) {
        if(call==null||destroyed){busy.set(false);return;}
        if(result.getResultCode()==Activity.RESULT_CANCELED){
            busy.set(false);JSObject response=new JSObject();response.put("status","cancelled");call.resolve(response);return;
        }
        Intent data=result.getData();
        Uri uri=data==null?null:data.getData();
        if(result.getResultCode()!=Activity.RESULT_OK||uri==null){busy.set(false);call.reject("Image unavailable");return;}
        try{io.execute(()->decode(call,()->ImageIntake.decodeUri(getContext().getContentResolver(),uri,()->destroyed)));}
        catch(RuntimeException e){busy.set(false);call.reject("Image decoder unavailable");}
    }
    private void decode(PluginCall call,Decoder decoder) {
        Bitmap bitmap=null;
        try{
            bitmap=decoder.decode();
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();
            OutputStream bounded=new OutputStream(){
                @Override public void write(int b)throws IOException{if(buffer.size()>=LIMIT)throw new IOException("image_size");buffer.write(b);}
                @Override public void write(byte[] b,int off,int len)throws IOException{if(len>LIMIT-buffer.size())throw new IOException("image_size");buffer.write(b,off,len);}
            };
            if(!bitmap.compress(Bitmap.CompressFormat.PNG,100,bounded)||buffer.size()==0)throw new IOException("image_encoding");
            JSObject asset=new JSObject();asset.put("id",UUID.randomUUID().toString());asset.put("w",bitmap.getWidth());
            asset.put("h",bitmap.getHeight());asset.put("mime","image/png");asset.put("base64",Base64.encodeToString(buffer.toByteArray(),Base64.NO_WRAP));
            JSObject response=new JSObject();response.put("status","asset");response.put("asset",asset);
            if(bitmap!=null){bitmap.recycle();bitmap=null;}
            busy.set(false);
            if(!destroyed)call.resolve(response);
        }catch(IOException|RuntimeException e){busy.set(false);if(!destroyed)call.reject("Unable to import image");}
        finally{if(bitmap!=null)bitmap.recycle();if(!destroyed)signalOverflow();}
    }
    @Override protected void handleOnDestroy(){destroyed=true;incoming.set(null);overflow.set(false);busy.set(false);io.shutdownNow();}
}
