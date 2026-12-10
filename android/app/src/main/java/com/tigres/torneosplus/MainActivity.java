package com.tigres.torneosplus;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.content.Intent;
import android.net.Uri;

public class MainActivity extends Activity {
    private static final String HOME = "https://lachapabeisbol-lab.github.io/torneos-plus-tigres/";
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.N) {
            ServiceWorkerController.getInstance().getServiceWorkerWebSettings()
                .setAllowFileAccess(false);
            ServiceWorkerController.getInstance().getServiceWorkerWebSettings()
                .setBlockNetworkLoads(false);
        }

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith(HOME)) {
                    // Solo la variante VP carga el receptor de la rama de prueba.
                    // La PWA pública estable y el Analizador no se modifican.
                    String inject = "(function() {" +
                        "if (window.__tigresVpReceiverLoaded) return;" +
                        "window.__tigresVpReceiverLoaded = true;" +
                        "var script = document.createElement('script');" +
                        "script.type = 'module';" +
                        "script.src = 'https://cdn.jsdelivr.net/gh/lachapabeisbol-lab/torneos-plus-tigres@fa5dbe8dae9bfed100fe8796b4a91ecbc3fa5edb/transferencia-calendario.js';" +
                        "script.onerror = function() { window.__tigresVpReceiverLoaded = false; };" +
                        "document.head.appendChild(script);" +
                    "})();";
                    view.evaluateJavascript(inject, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && "lachapabeisbol-lab.github.io".equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if ("https".equalsIgnoreCase(uri.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
                return true;
            }
        });
        webView.loadUrl(HOME);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
