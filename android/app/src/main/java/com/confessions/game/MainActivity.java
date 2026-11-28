package com.confessions.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String TAG = "ConfessionsApp";
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + APP_HOST + "/index.html";
    private static final String ASSET_PREFIX = "www/";
    private static final long BACK_PRESS_WINDOW_MS = 2000L;

    private FrameLayout rootContainer;
    private WebView webView;
    private long lastBackPressedMs = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        try {
            Window window = getWindow();
            if (window != null) {
                window.addFlags(
                        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                                | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                );
            }

            rootContainer = new FrameLayout(this);
            rootContainer.setBackgroundColor(Color.parseColor("#0D0C0F"));
            setContentView(rootContainer);

            initWebView();

            // Apply immersive mode AFTER setContentView so DecorView & InsetsController are initialized.
            rootContainer.post(new Runnable() {
                @Override
                public void run() {
                    applyImmersiveMode();
                }
            });
        } catch (Throwable t) {
            Log.e(TAG, "Failed to initialize Confessions", t);
            showStartupError(t);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void initWebView() {
        if (rootContainer == null) {
            return;
        }
        rootContainer.removeAllViews();

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(Color.parseColor("#0D0C0F"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setHapticFeedbackEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                if (consoleMessage != null && consoleMessage.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e(TAG, "WebView JS Error: " + consoleMessage.message()
                            + " (" + consoleMessage.sourceId() + ":" + consoleMessage.lineNumber() + ")");
                }
                return super.onConsoleMessage(consoleMessage);
            }
        });

        webView.setWebViewClient(new LocalAssetWebViewClient(this, getAssets()));

        rootContainer.addView(webView);
        webView.loadUrl(START_URL);
    }

    void handleRenderProcessGone() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (webView != null) {
                        if (rootContainer != null) {
                            rootContainer.removeView(webView);
                        }
                        webView.destroy();
                        webView = null;
                    }
                    initWebView();
                } catch (Throwable t) {
                    Log.e(TAG, "Failed to recover WebView renderer", t);
                    showStartupError(t);
                }
            }
        });
    }

    private void showStartupError(Throwable t) {
        try {
            StringWriter sw = new StringWriter();
            t.printStackTrace(new PrintWriter(sw));

            ScrollView scrollView = new ScrollView(this);
            scrollView.setBackgroundColor(Color.parseColor("#0D0C0F"));
            TextView tv = new TextView(this);
            tv.setTextColor(Color.parseColor("#F2ECE4"));
            tv.setTextSize(12f);
            tv.setPadding(32, 32, 32, 32);
            tv.setText("Confessions failed to start:\n\n" + sw.toString());
            scrollView.addView(tv);
            setContentView(scrollView);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (rootContainer != null) {
            rootContainer.post(new Runnable() {
                @Override
                public void run() {
                    applyImmersiveMode();
                }
            });
        }
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            try {
                if (rootContainer != null) {
                    rootContainer.removeView(webView);
                }
                webView.loadUrl("about:blank");
                webView.stopLoading();
                webView.setWebChromeClient(null);
                webView.setWebViewClient(null);
                webView.destroy();
            } catch (Throwable ignored) {
            }
            webView = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackPressedMs < BACK_PRESS_WINDOW_MS) {
            super.onBackPressed();
            return;
        }
        lastBackPressedMs = now;
        Toast.makeText(this, "Press back again to exit Confessions", Toast.LENGTH_SHORT).show();
    }

    @SuppressWarnings("deprecation")
    private void applyImmersiveMode() {
        try {
            Window window = getWindow();
            if (window == null) {
                return;
            }
            View decorView = window.getDecorView();
            if (decorView == null) {
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                window.setDecorFitsSystemWindows(false);
                WindowInsetsController controller = decorView.getWindowInsetsController();
                if (controller != null) {
                    controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    controller.setSystemBarsBehavior(
                            WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    );
                }
            } else {
                decorView.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_FULLSCREEN
                );
            }
        } catch (Throwable t) {
            Log.w(TAG, "Could not apply immersive mode", t);
        }
    }

    private static final class LocalAssetWebViewClient extends WebViewClient {
        private final MainActivity activity;
        private final AssetManager assets;

        LocalAssetWebViewClient(MainActivity activity, AssetManager assets) {
            this.activity = activity;
            this.assets = assets;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null) {
                return null;
            }
            Uri uri = request.getUrl();
            if (uri == null || !APP_HOST.equalsIgnoreCase(uri.getHost())) {
                return null;
            }

            String rawPath = uri.getPath();
            if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
                rawPath = "/index.html";
            }

            String normalized = rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
            if (normalized.contains("..")) {
                return notFoundResponse();
            }

            try {
                InputStream stream = assets.open(ASSET_PREFIX + normalized);
                String mimeType = guessMimeType(normalized);
                String encoding = isTextMime(mimeType) ? "UTF-8" : null;
                Map<String, String> headers = new HashMap<>();
                headers.put("Access-Control-Allow-Origin", "*");
                headers.put("Cache-Control", "no-cache");
                return new WebResourceResponse(mimeType, encoding, 200, "OK", headers, stream);
            } catch (IOException ex) {
                return notFoundResponse();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request == null) {
                return true;
            }
            Uri uri = request.getUrl();
            return uri == null || !APP_HOST.equalsIgnoreCase(uri.getHost());
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.w(TAG, "WebView render process gone, reloading...");
            activity.handleRenderProcessGone();
            return true;
        }

        private static WebResourceResponse notFoundResponse() {
            byte[] body = "Not Found".getBytes(StandardCharsets.UTF_8);
            return new WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    404,
                    "Not Found",
                    null,
                    new ByteArrayInputStream(body)
            );
        }

        private static String guessMimeType(String path) {
            String lower = path.toLowerCase(Locale.US);
            if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
            if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
            if (lower.endsWith(".css")) return "text/css";
            if (lower.endsWith(".json")) return "application/json";
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
            if (lower.endsWith(".webp")) return "image/webp";
            if (lower.endsWith(".svg")) return "image/svg+xml";
            if (lower.endsWith(".ico")) return "image/x-icon";
            if (lower.endsWith(".woff2")) return "font/woff2";
            if (lower.endsWith(".woff")) return "font/woff";
            if (lower.endsWith(".ttf")) return "font/ttf";
            if (lower.endsWith(".wav")) return "audio/wav";
            if (lower.endsWith(".mp3")) return "audio/mpeg";
            if (lower.endsWith(".ogg")) return "audio/ogg";
            return "application/octet-stream";
        }

        private static boolean isTextMime(String mimeType) {
            return mimeType.startsWith("text/")
                    || "application/javascript".equals(mimeType)
                    || "application/json".equals(mimeType)
                    || "image/svg+xml".equals(mimeType);
        }
    }
}
