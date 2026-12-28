package com.minngyardamqim.ustaz.pilot;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/ustaz/learn";
    private static final int OPEN_PROGRESS = 701, CREATE_PROGRESS = 702, MAX_PROGRESS = 4096;
    private WebView web;
    private String pendingExport;
    private boolean documentBusy;

    private void script(String message) {
        if (!isFinishing() && !isDestroyed() && web != null) web.evaluateJavascript(message, null);
    }

    private void pickerResult(boolean ok) {
        documentBusy = false;
        script("window.UstazProgressPickerResult&&window.UstazProgressPickerResult(" + ok + ")");
    }

    private void pickDocument(boolean create, String data) {
        if (documentBusy || isFinishing()) return;
        if (create && (data == null || data.getBytes(StandardCharsets.UTF_8).length > MAX_PROGRESS)) {
            pickerResult(false);
            return;
        }
        Intent intent = new Intent(create ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        if (create) intent.putExtra(Intent.EXTRA_TITLE, "ustaz-progress.json");
        try {
            pendingExport = data;
            documentBusy = true;
            startActivityForResult(intent, create ? CREATE_PROGRESS : OPEN_PROGRESS);
        } catch (ActivityNotFoundException | SecurityException ex) {
            pendingExport = null;
            pickerResult(false);
        }
    }

    private final class TransferPicker {
        @JavascriptInterface public void importProgress() {
            runOnUiThread(() -> pickDocument(false, null));
        }
        @JavascriptInterface public void exportProgress(String data) {
            runOnUiThread(() -> pickDocument(true, data));
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != CREATE_PROGRESS && request != OPEN_PROGRESS) return;
        String export = pendingExport;
        pendingExport = null;
        if (result != RESULT_OK) { documentBusy = false; return; }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) { pickerResult(false); return; }
        new Thread(() -> {
            try {
                if (request == CREATE_PROGRESS) {
                    if (export == null) throw new IOException("No pending export");
                    try (OutputStream stream = getContentResolver().openOutputStream(uri, "wt")) {
                        if (stream == null) throw new IOException("No document output");
                        stream.write(export.getBytes(StandardCharsets.UTF_8));
                    }
                    runOnUiThread(() -> pickerResult(true));
                } else {
                    final String content;
                    try (InputStream stream = getContentResolver().openInputStream(uri);
                         ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                        if (stream == null) throw new IOException("No document input");
                        byte[] buffer = new byte[1024];
                        int n;
                        while ((n = stream.read(buffer)) != -1) {
                            if (bytes.size() + n > MAX_PROGRESS) throw new IOException("Document too large");
                            bytes.write(buffer, 0, n);
                        }
                        content = bytes.toString("UTF-8");
                    }
                    runOnUiThread(() -> {
                        documentBusy = false;
                        script("window.UstazReceiveProgress&&window.UstazReceiveProgress(" + JSONObject.quote(content) + ")");
                    });
                }
            } catch (IOException | RuntimeException ex) {
                runOnUiThread(() -> pickerResult(false));
            }
        }, "ustaz-document").start();
    }

    // The WebView loads only bundled lesson files and cannot load network content.
    // Persist just the fixed course-state record before reporting success to JavaScript.
    private static final class ProgressStore {
        private static final String KEY = "course_state";
        private final SharedPreferences prefs;
        ProgressStore(SharedPreferences prefs) { this.prefs = prefs; }
        @JavascriptInterface public String read() { return prefs.getString(KEY, null); }
        @JavascriptInterface public boolean write(String value) {
            return value != null && value.length() <= 600000
                && prefs.edit().putString(KEY, value).commit();
        }
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(237,242,250));
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            }
            return insets;
        });
        if (android.os.Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setSupportZoom(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new ProgressStore(getSharedPreferences("ustaz_progress", MODE_PRIVATE)), "UstazOfflineProgress");
        web.addJavascriptInterface(new TransferPicker(), "UstazOfflineTransfer");
        web.setWebViewClient(new WebViewClient() {
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !START.equals(url);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !START.equals(req.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (!"GET".equals(req.getMethod()) || !"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return empty();
                String p = uri.getPath();
                if (p == null) return empty();
                try {
                    switch (p) {
                        case "/assets/appearance-v1.css": return new WebResourceResponse("text/css", "UTF-8", getAssets().open("appearance-v1.css"));
                        case "/assets/appearance-v1.js": return new WebResourceResponse("application/javascript", "UTF-8", getAssets().open("appearance-v1.js"));
                        case "/ustaz/progress-transfer.js": return new WebResourceResponse("application/javascript", "UTF-8", getAssets().open("progress-transfer.js"));
                        case "/ustaz/learn": return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                        case "/ustaz/manifest.webmanifest": return new WebResourceResponse("application/manifest+json", "UTF-8", getAssets().open("manifest.webmanifest"));
                        case "/ustaz/icon-192.png": return new WebResourceResponse("image/png", null, getAssets().open("icon-192.png"));
                        case "/ustaz/icon-512.png": return new WebResourceResponse("image/png", null, getAssets().open("icon-512.png"));
                        default: return empty();
                    }
                } catch (IOException e) { return empty(); }
            }
        });
        frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        frame.requestApplyInsets();
        try (InputStream in=getAssets().open("index.html"); ByteArrayOutputStream buf=new ByteArrayOutputStream()) {
            byte[] bytes=new byte[8192];
            int read;
            while ((read=in.read(bytes))!=-1) buf.write(bytes,0,read);
            web.loadDataWithBaseURL(START,buf.toString("UTF-8"),"text/html","UTF-8",START);
        } catch (IOException e) {
            web.loadData("<meta charset=utf-8><p>AI Ustaz: lesson file is missing.</p>","text/html","UTF-8");
        }
    }
    private static WebResourceResponse empty() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
}
