package app.printit;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.print.PrintHelper;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public final class MainActivity extends Activity {
    private static final int PICK_IMAGE = 1;
    private static final int MAX_SIDE = 3500;
    private final ExecutorService decoder = Executors.newSingleThreadExecutor();
    private Future<?> pending;
    private int generation;
    private Bitmap image;
    private ImageView preview;
    private TextView status;
    private Button choose, print;
    private boolean printing;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        createUi();
        receive(getIntent());
    }
    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
    private void createUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.rgb(248, 249, 246));
        root.setPadding(dp(20), dp(16), dp(20), dp(16));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(dp(20) + insets.getSystemWindowInsetLeft(),
                dp(16) + insets.getSystemWindowInsetTop(),
                dp(20) + insets.getSystemWindowInsetRight(),
                dp(16) + insets.getSystemWindowInsetBottom());
            return insets;
        });
        TextView title = new TextView(this);
        title.setText(R.string.title);
        title.setTextSize(28);
        title.setTextColor(Color.rgb(35, 64, 49));
        title.setGravity(Gravity.CENTER);
        root.addView(title, new LinearLayout.LayoutParams(-1, -2));
        preview = new ImageView(this);
        preview.setScaleType(ImageView.ScaleType.FIT_CENTER);
        preview.setBackgroundColor(Color.WHITE);
        preview.setContentDescription(getString(R.string.preview));
        LinearLayout.LayoutParams imageArea = new LinearLayout.LayoutParams(-1, 0, 1);
        imageArea.setMargins(0, dp(12), 0, dp(12));
        root.addView(preview, imageArea);
        status = new TextView(this);
        status.setText(R.string.empty);
        status.setTextSize(16);
        status.setGravity(Gravity.CENTER);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        root.addView(status, new LinearLayout.LayoutParams(-1, -2));
        choose = new Button(this);
        choose.setText(R.string.choose);
        choose.setAllCaps(false);
        choose.setTextSize(18);
        choose.setOnClickListener(v -> chooseImage());
        root.addView(choose, new LinearLayout.LayoutParams(-1, dp(56)));
        print = new Button(this);
        print.setText(R.string.print);
        print.setAllCaps(false);
        print.setTextSize(22);
        print.setEnabled(false);
        print.setOnClickListener(v -> openPrint());
        root.addView(print, new LinearLayout.LayoutParams(-1, dp(64)));
        setContentView(root);
        root.requestApplyInsets();
    }
    private void receive(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if ("text/plain".equals(type)) { clearImage(R.string.link); return; }
        if (type == null || !type.startsWith("image/")) { clearImage(R.string.invalid); return; }
        try {
            Uri uri;
            if (android.os.Build.VERSION.SDK_INT >= 33) {
                uri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
            } else {
                uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            }
            if (uri == null && intent.getClipData() != null && intent.getClipData().getItemCount() == 1) {
                uri = intent.getClipData().getItemAt(0).getUri();
            }
            loadImage(uri);
        } catch (RuntimeException e) {
            clearImage(R.string.invalid);
        }
    }
    private void chooseImage() {
        Intent picker = new Intent(Intent.ACTION_GET_CONTENT);
        picker.setType("image/*");
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        try { startActivityForResult(picker, PICK_IMAGE); }
        catch (ActivityNotFoundException e) { status.setText(R.string.no_picker); }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_IMAGE && result == RESULT_OK) loadImage(data == null ? null : data.getData());
    }
    private void clearImage(int message) {
        generation++;
        if (pending != null) pending.cancel(true);
        image = null;
        preview.setImageDrawable(null);
        print.setEnabled(false);
        status.setText(message);
    }
    private void loadImage(Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme())) { clearImage(R.string.invalid); return; }
        clearImage(R.string.loading);
        int ticket = generation;
        pending = decoder.submit(() -> {
            try {
                Bitmap bitmap = ImageDecoder.decodeBitmap(
                    ImageDecoder.createSource(getContentResolver(), uri),
                    (d, info, source) -> {
                        int[] size = ImageBounds.fit(info.getSize().getWidth(), info.getSize().getHeight(), MAX_SIDE);
                        d.setTargetSize(size[0], size[1]);
                        d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    });
                runOnUiThread(() -> {
                    if (ticket != generation || isDestroyed()) { bitmap.recycle(); return; }
                    image = bitmap;
                    preview.setImageBitmap(bitmap);
                    status.setText(R.string.ready);
                    print.setEnabled(!printing);
                });
            } catch (IOException | RuntimeException | OutOfMemoryError e) {
                runOnUiThread(() -> {
                    if (ticket == generation && !isDestroyed()) clearImage(R.string.invalid);
                });
            }
        });
    }
    private void openPrint() {
        if (image == null || printing) return;
        if (!PrintHelper.systemSupportsPrint()) { status.setText(R.string.no_print); return; }
        printing = true;
        choose.setEnabled(false);
        print.setEnabled(false);
        try {
            PrintHelper helper = new PrintHelper(this);
            helper.setScaleMode(PrintHelper.SCALE_MODE_FIT);
            helper.setOrientation(image.getWidth() > image.getHeight()
                ? PrintHelper.ORIENTATION_LANDSCAPE : PrintHelper.ORIENTATION_PORTRAIT);
            helper.setColorMode(PrintHelper.COLOR_MODE_COLOR);
            helper.printBitmap(getString(R.string.print_job), image,
                () -> runOnUiThread(this::finishPrint));
        } catch (RuntimeException e) {
            finishPrint();
            status.setText(R.string.no_print);
        }
    }
    private void finishPrint() {
        if (isDestroyed()) return;
        printing = false;
        choose.setEnabled(true);
        print.setEnabled(image != null);
    }
    @Override protected void onDestroy() {
        generation++;
        if (pending != null) pending.cancel(true);
        decoder.shutdownNow();
        super.onDestroy();
    }
}
