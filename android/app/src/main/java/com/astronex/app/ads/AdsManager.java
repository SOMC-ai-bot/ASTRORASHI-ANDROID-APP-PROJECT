package com.astronex.app.ads;

import android.app.Activity;
import android.content.Context;
import android.util.Log;

import com.google.android.gms.ads.MobileAds;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Central AdMob orchestration singleton coordinating:
 * - Google Mobile Ads SDK initialization (only when Free & UMP consent granted)
 * - ConsentManager (Google UMP SDK)
 * - PremiumEntitlementChecker (Play Billing + Verified Backend state)
 * - AdFrequencyManager (5-min cooldown, 3/day cap, launch/auth grace periods)
 * - InterstitialAdManager
 * - InlineAdaptiveBannerManager
 * - Screen & protected-flow ad blocking
 */
public class AdsManager {

    private static final String TAG = "AstroAdsManager";
    private static AdsManager instance;

    private final ConsentManager consentManager;
    private final PremiumEntitlementChecker entitlementChecker;
    private final AdFrequencyManager frequencyManager;
    private final InterstitialAdManager interstitialAdManager;
    private final InlineAdaptiveBannerManager inlineAdaptiveBannerManager;

    private final Set<String> activeProtectedFlows = Collections.synchronizedSet(new HashSet<>());
    private volatile String currentScreen = "home";
    private volatile boolean mobileAdsInitialized = false;
    private volatile boolean mobileAdsInitializing = false;

    public interface StatusListener {
        void onEntitlementChanged(PremiumEntitlementChecker.EntitlementState state, String source);
        void onConsentUpdated(boolean canRequestAds, boolean privacyOptionsRequired, String error);
    }

    private StatusListener statusListener;

    private AdsManager(Context context) {
        Context appCtx = context.getApplicationContext();
        this.consentManager = new ConsentManager(appCtx);
        this.entitlementChecker = new PremiumEntitlementChecker(appCtx);
        this.frequencyManager = new AdFrequencyManager(appCtx);
        this.interstitialAdManager = new InterstitialAdManager(this.frequencyManager);
        this.inlineAdaptiveBannerManager = new InlineAdaptiveBannerManager();

        setupWiring();
    }

    public static synchronized AdsManager getInstance(Context context) {
        if (instance == null) {
            instance = new AdsManager(context);
        }
        return instance;
    }

    private void setupWiring() {
        entitlementChecker.setListener((newState, source) -> {
            Log.d(TAG, "Entitlement state updated -> " + newState + " (source=" + source + ")");
            if (newState != PremiumEntitlementChecker.EntitlementState.INACTIVE) {
                // ACTIVE Premium OR UNKNOWN unverified -> strictly disable & tear down ALL ads immediately
                interstitialAdManager.clearAndDisable();
                inlineAdaptiveBannerManager.destroyAll();
            }
            if (statusListener != null) {
                statusListener.onEntitlementChanged(newState, source);
            }
        });

        interstitialAdManager.setEligibilitySupplier(new InterstitialAdManager.EligibilitySupplier() {
            @Override
            public boolean canLoadInterstitial() {
                return isEligibleToInitializeOrLoadAds();
            }

            @Override
            public boolean canShowInterstitialOnScreen(String screenName) {
                String targetScreen = screenName != null ? screenName : currentScreen;
                return isEligibleToInitializeOrLoadAds()
                        && !AdMobConfig.isScreenExcluded(targetScreen)
                        && activeProtectedFlows.isEmpty();
            }
        });

        inlineAdaptiveBannerManager.setEligibilitySupplier(screenName -> {
            String targetScreen = screenName != null ? screenName : currentScreen;
            return isEligibleToInitializeOrLoadAds()
                    && AdMobConfig.isBannerScreenEligible(targetScreen)
                    && activeProtectedFlows.isEmpty();
        });
    }

    public void setStatusListener(StatusListener listener) {
        this.statusListener = listener;
    }

    public void initializeOnLaunch(Activity activity) {
        // 1. Refresh Google UMP consent first
        consentManager.refreshConsent(activity, (canRequestAds, privacyOptionsRequired, error) -> {
            if (statusListener != null) {
                statusListener.onConsentUpdated(canRequestAds, privacyOptionsRequired, error);
            }
            // 2. Refresh Google Play Billing subscriptions
            entitlementChecker.refreshPlayBillingEntitlement(() -> tryInitializeMobileAdsAndPreload(activity));
        });
    }

    public void refreshConsent(Activity activity, ConsentManager.ConsentCallback callback) {
        consentManager.refreshConsent(activity, (canRequestAds, privacyOptionsRequired, error) -> {
            if (statusListener != null) {
                statusListener.onConsentUpdated(canRequestAds, privacyOptionsRequired, error);
            }
            tryInitializeMobileAdsAndPreload(activity);
            if (callback != null) {
                callback.onComplete(canRequestAds, privacyOptionsRequired, error);
            }
        });
    }

    public void showPrivacyOptionsForm(Activity activity, ConsentManager.ConsentCallback callback) {
        consentManager.showPrivacyOptionsForm(activity, (canRequestAds, privacyOptionsRequired, error) -> {
            if (statusListener != null) {
                statusListener.onConsentUpdated(canRequestAds, privacyOptionsRequired, error);
            }
            tryInitializeMobileAdsAndPreload(activity);
            if (callback != null) {
                callback.onComplete(canRequestAds, privacyOptionsRequired, error);
            }
        });
    }

    public void updateBackendVerifiedEntitlement(
            Activity activity,
            PremiumEntitlementChecker.EntitlementState backendState,
            String source
    ) {
        entitlementChecker.updateBackendVerifiedEntitlement(backendState, source);
        if (entitlementChecker.isConfirmedFree()) {
            tryInitializeMobileAdsAndPreload(activity);
        } else {
            interstitialAdManager.clearAndDisable();
            inlineAdaptiveBannerManager.destroyAll();
        }
    }

    public void refreshPlayBilling(Activity activity, Runnable onComplete) {
        entitlementChecker.refreshPlayBillingEntitlement(() -> {
            if (entitlementChecker.isConfirmedFree()) {
                tryInitializeMobileAdsAndPreload(activity);
            } else {
                interstitialAdManager.clearAndDisable();
                inlineAdaptiveBannerManager.destroyAll();
            }
            if (onComplete != null) {
                onComplete.run();
            }
        });
    }

    /**
     * MobileAds SDK is initialized ONLY when:
     * 1. User's entitlement is CONFIRMED INACTIVE (Free user)
     * 2. UMP Consent permits ad requests (canRequestAds == true)
     */
    public synchronized void tryInitializeMobileAdsAndPreload(Activity activity) {
        if (!isEligibleToInitializeOrLoadAds()) {
            return;
        }
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            return;
        }

        if (mobileAdsInitialized) {
            interstitialAdManager.preloadIfEligible(activity);
            return;
        }
        if (mobileAdsInitializing) {
            return;
        }

        mobileAdsInitializing = true;
        MobileAds.initialize(activity.getApplicationContext(), initializationStatus -> {
            mobileAdsInitializing = false;
            mobileAdsInitialized = true;
            Log.d(TAG, "Google Mobile Ads SDK initialized for Free user.");
            if (isEligibleToInitializeOrLoadAds()) {
                interstitialAdManager.preloadIfEligible(activity);
            }
        });
    }

    public boolean isEligibleToInitializeOrLoadAds() {
        return entitlementChecker.isConfirmedFree() && consentManager.canRequestAds();
    }

    public void setCurrentScreen(String screenName) {
        this.currentScreen = screenName != null ? screenName.trim().toLowerCase() : "home";
        if (AdMobConfig.isScreenExcluded(this.currentScreen) || !AdMobConfig.isBannerScreenEligible(this.currentScreen)) {
            inlineAdaptiveBannerManager.destroyAll();
        }
    }

    public void setProtectedFlow(String flowName, boolean active) {
        if (flowName == null || flowName.trim().isEmpty()) return;
        String key = flowName.trim().toLowerCase();
        if (active) {
            activeProtectedFlows.add(key);
        } else {
            activeProtectedFlows.remove(key);
        }
        boolean suppressed = !activeProtectedFlows.isEmpty() || !entitlementChecker.isConfirmedFree();
        inlineAdaptiveBannerManager.setOverlaysSuppressed(suppressed);
    }

    public void recordAuthTransition() {
        frequencyManager.recordAuthTransition();
    }

    public void configureFrequency(long minIntervalMs, int maxPerDay) {
        frequencyManager.configure(minIntervalMs, maxPerDay);
    }

    public void onActivityResumed(Activity activity) {
        interstitialAdManager.setAppInForeground(true);
        inlineAdaptiveBannerManager.onResume();
        refreshPlayBilling(activity, null);
    }

    public void onActivityPaused() {
        interstitialAdManager.setAppInForeground(false);
        inlineAdaptiveBannerManager.onPause();
    }

    public void onActivityDestroyed() {
        inlineAdaptiveBannerManager.destroyAll();
        interstitialAdManager.clearAndDisable();
    }

    public ConsentManager getConsentManager() {
        return consentManager;
    }

    public PremiumEntitlementChecker getEntitlementChecker() {
        return entitlementChecker;
    }

    public AdFrequencyManager getFrequencyManager() {
        return frequencyManager;
    }

    public InterstitialAdManager getInterstitialAdManager() {
        return interstitialAdManager;
    }

    public InlineAdaptiveBannerManager getInlineAdaptiveBannerManager() {
        return inlineAdaptiveBannerManager;
    }

    public String getCurrentScreen() {
        return currentScreen;
    }
}
