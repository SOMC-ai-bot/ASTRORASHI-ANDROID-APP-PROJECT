package com.astronex.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.astronex.app.ads.AdsManager;
import com.astronex.app.ads.AstroAdsPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AstroAdsPlugin.class);
        super.onCreate(savedInstanceState);

        AdsManager.getInstance(this).initializeOnLaunch(this);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        AdsManager.getInstance(this).onActivityResumed(this);
    }

    @Override
    public void onPause() {
        AdsManager.getInstance(this).onActivityPaused();
        super.onPause();
    }

    @Override
    public void onDestroy() {
        AdsManager.getInstance(this).onActivityDestroyed();
        super.onDestroy();
    }
}
