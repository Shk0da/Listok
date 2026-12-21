package ru.listok.daily;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.*;

public final class MainActivity extends Activity {
    private WebView page;
    private Store store;
    private static final String HOME = "file:///android_asset/index.html";
    private static final int REQUEST = 43;
    private boolean active;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = Store.get(this);
        Reminders.channel(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(246,238,217));
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            w.setNavigationBarContrastEnforced(false);
            root.setOnApplyWindowInsetsListener((v, wi) -> {
                Insets space = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(space.left, space.top, space.right, space.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        page = new WebView(this);
        page.setBackgroundColor(Color.rgb(246,238,217));
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        page.setVerticalScrollBarEnabled(false);
        WebSettings settings = page.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setJavaScriptEnabled(true);
        settings.setSupportZoom(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return true; }
            @Override public void onPageFinished(WebView v, String url) {
                if (HOME.equals(url)) refresh();
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                if (page == v) {
                    ((ViewGroup)v.getParent()).removeView(v);
                    page = null;
                    v.destroy();
                    if (!isFinishing() && !isDestroyed()) recreate();
                }
                return true;
            }
        });
        page.addJavascriptInterface(new AppBridge(), "Listok");
        root.addView(page, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        page.loadUrl(HOME);
    }
    private void js(String script) {
        if (page != null && !isFinishing() && !isDestroyed()) page.evaluateJavascript(script, null);
    }
    private void refresh() { js("window.app && app.refresh()"); }
    private void back() {
        if (page == null) { finish(); return; }
        page.evaluateJavascript("window.app && app.back()", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if ("ru.listok.daily.OPEN".equals(intent.getAction())) js("window.app && app.home()");
    }
    private final Runnable dateCheck = new Runnable() {
        @Override public void run() {
            if (page == null || !active) return;
            js("window.app && app.checkDate()");
            page.postDelayed(this, 30000);
        }
    };
    @Override protected void onResume() {
        super.onResume();
        active = true;
        if (page != null) {
            page.onResume();
            Reminders.sync(this, true);
            refresh();
            page.removeCallbacks(dateCheck);
            page.postDelayed(dateCheck, 30000);
        }
    }
    @Override protected void onPause() {
        active = false;
        if (page != null) {
            page.removeCallbacks(dateCheck);
            page.onPause();
        }
        super.onPause();
    }
    @Override protected void onDestroy() {
        if (page != null) {
            ((ViewGroup)page.getParent()).removeView(page);
            page.removeJavascriptInterface("Listok");
            page.destroy();
            page = null;
        }
        super.onDestroy();
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code == REQUEST) {
            Reminders.sync(this, true);
            refresh();
        }
    }
    private void openSystem(boolean precise) {
        Intent intent = new Intent();
        Uri appUri = Uri.parse("package:" + getPackageName());
        if (precise && Build.VERSION.SDK_INT >= 31) {
            intent.setAction(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).setData(appUri);
        } else {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm.areNotificationsEnabled()) {
                intent.setAction(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                  .putExtra(Settings.EXTRA_CHANNEL_ID, Reminders.CHANNEL);
            } else intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        }
        try { startActivity(intent); }
        catch (ActivityNotFoundException | SecurityException ex) {
            try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, appUri)); }
            catch (RuntimeException e) { Toast.makeText(this,"Откройте настройки приложения «Листок»",Toast.LENGTH_LONG).show(); }
        }
    }
    private void askNotifications() {
        if (Reminders.allowed(this)) { refresh(); return; }
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                (!store.prefs.getBoolean("asked", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            store.prefs.edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST);
        } else openSystem(false);
    }
    public final class AppBridge {
        @JavascriptInterface public String read(boolean archived) {
            try {
                synchronized(Reminders.class) { return store.snapshot(MainActivity.this, archived).toString(); }
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public boolean write(String raw) {
            try {
                JSONObject change = new JSONObject(raw);
                synchronized(Reminders.class) {
                    store.mutate(change);
                    Reminders.sync(MainActivity.this, !"options".equals(change.optString("op")));
                }
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public String today() { return java.time.LocalDate.now().toString(); }
        @JavascriptInterface public void request(String kind) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if ("notify".equals(kind)) askNotifications();
                else if ("exact".equals(kind)) openSystem(true);
                else if ("time".equals(kind)) {
                    int minute = store.minute();
                    TimePickerDialog dialog = new TimePickerDialog(MainActivity.this,
                        (view, hour, min) -> js("window.app && app.setTime(" + (hour*60+min) + ")"),
                        minute/60, minute%60, true);
                    dialog.setTitle("Время напоминания");
                    dialog.show();
                }
            });
        }
    }
}
