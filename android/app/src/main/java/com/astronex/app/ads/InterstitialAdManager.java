package com.astronex.app.ads;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;

/**
 * Manages preloading, lifecycle-safe display, reload-on-dismiss,
 * and immediate teardown of Google AdMob Interstitial Ads for Free users only.
 */
public class InterstitialAdManager {

    private static final String TAG = "AstroInterstitialMgr";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AdFrequencyManager frequencyManager;

    private InterstitialAd loadedInterstitial = null;
    private boolean isLoading = false;
    private boolean appInForeground = true;

    public interface ShowResultCallback {
        void onResult(boolean shown, String reason);
    }

    public interface EligibilitySupplier {
        boolean canLoadInterstitial();
        boolean canShowInterstitialOnScreen(String screenName);
    }

    private EligibilitySupplier eligibilitySupplier;

    public InterstitialAdManager(AdFrequencyManager frequencyManager) {
        this.frequencyManager = frequencyManager;
    }

    public void setEligibilitySupplier(EligibilitySupplier supplier) {
        this.eligibilitySupplier = supplier;
    }

    public void setAppInForeground(boolean inForeground) {
        this.appInForeground = inForeground;
    }

    /**
     * Preloads an interstitial advertisement only when user is confirmed Free and UMP consent allows ads.
     */
    public void preloadIfEligible(Activity activity) {
        mainHandler.post(() -> {
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
                return;
            }
            if (eligibilitySupplier == null || !eligibilitySupplier.canLoadInterstitial()) {
                return;
            }
            if (loadedInterstitial != null || isLoading) {
                return;
            }

            isLoading = true;
            String adUnitId = AdMobConfig.getInterstitialAdUnitId();
            AdRequest request = new AdRequest.Builder().build();

            InterstitialAd.load(activity, adUnitId, request, new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd interstitialAd) {
                    isLoading = false;
                    // Double-check user didn't upgrade to Premium while the request was in flight
                    if (eligibilitySupplier == null || !eligibilitySupplier.canLoadInterstitial()) {
                        loadedInterstitial = null;
                        return;
                    }
                    loadedInterstitial = interstitialAd;
                    Log.d(TAG, "Interstitial ad preloaded successfully.");
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    isLoading = false;
                    loadedInterstitial = null;
                    Log.w(TAG, "Interstitial failed to load (non-blocking): " + loadAdError.getMessage());
                }
            });
        });
    }

    /**
     * Shows a preloaded interstitial ONLY when:
     * 1. App is foregrounded & activity is valid
     * 2. User is confirmed Free & screen/flow is not excluded
     * 3. Frequency caps & grace periods pass
     * 4. Ad is already loaded (never delays navigation waiting for load)
     */
    public void showIfEligible(
            Activity activity,
            String screenName,
            String triggerAction,
            ShowResultCallback callback
    ) {
        mainHandler.post(() -> {
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
                notifyCallback(callback, false, "activity_unavailable");
                return;
            }
            if (!appInForeground) {
                notifyCallback(callback, false, "app_in_background");
                return;
            }
            if (eligibilitySupplier == null || !eligibilitySupplier.canShowInterstitialOnScreen(screenName)) {
                notifyCallback(callback, false, "entitlement_or_screen_blocked");
                return;
            }

            AdFrequencyManager.EligibilityResult freqCheck = frequencyManager.canShowInterstitial();
            if (!freqCheck.allowed) {
                notifyCallback(callback, false, freqCheck.reason);
                return;
            }

            if (loadedInterstitial == null) {
                // Continue user action immediately; opportunistically preload for a later transition
                preloadIfEligible(activity);
                notifyCallback(callback, false, "ad_not_loaded_yet");
                return;
            }

            final InterstitialAd adToShow = loadedInterstitial;
            loadedInterstitial = null; // Consume reference immediately to prevent duplicate display
            frequencyManager.setAdShowing(true);

            adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdShowedFullScreenContent() {
                    frequencyManager.recordInterstitialShown();
                    Log.d(TAG, "Interstitial shown for trigger=" + triggerAction);
                }

                @Override
                public void onAdDismissedFullScreenContent() {
                    frequencyManager.setAdShowing(false);
                    adToShow.setFullScreenContentCallback(null);
                    // Reload only if still confirmed Free
                    preloadIfEligible(activity);
                    notifyCallback(callback, true, "dismissed");
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                    frequencyManager.setAdShowing(false);
                    adToShow.setFullScreenContentCallback(null);
                    Log.w(TAG, "Interstitial failed to show: " + adError.getMessage());
                    preloadIfEligible(activity);
                    notifyCallback(callback, false, "failed_to_show");
                }
            });

            adToShow.show(activity);
        });
    }

    /**
     * Immediately discards any cached interstitial ad and cancels showing state.
     * Called when Premium becomes active or entitlement becomes UNKNOWN.
     */
    public void clearAndDisable() {
        mainHandler.post(() -> {
            if (loadedInterstitial != null) {
                loadedInterstitial.setFullScreenContentCallback(null);
                loadedInterstitial = null;
            }
            isLoading = false;
        });
    }

    public boolean isAdReady() {
        return loadedInterstitial != null;
    }

    private void notifyCallback(ShowResultCallback callback, boolean shown, String reason) {
        if (callback != null) {
            callback.onResult(shown, reason);
        }
    }
}
