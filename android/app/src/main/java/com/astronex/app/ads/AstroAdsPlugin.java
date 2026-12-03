package com.astronex.app.ads;

import android.app.Activity;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Capacitor 8 Native Bridge exposing AstroRashi's Google AdMob, UMP Consent,
 * Play Billing Entitlement, Frequency Cap, Interstitial, and Inline Adaptive Banner APIs
 * directly to the WebView React application.
 */
@CapacitorPlugin(name = "AstroAds")
public class AstroAdsPlugin extends Plugin {

    private AdsManager adsManager;

    @Override
    public void load() {
        super.load();
        adsManager = AdsManager.getInstance(getContext());

        adsManager.setStatusListener(new AdsManager.StatusListener() {
            @Override
            public void onEntitlementChanged(PremiumEntitlementChecker.EntitlementState state, String source) {
                JSObject payload = new JSObject();
                payload.put("state", state.name());
                payload.put("source", source);
                payload.put("hasActiveSubscription", adsManager.getEntitlementChecker().hasActiveSubscription());
                payload.put("hasAdFreeIap", adsManager.getEntitlementChecker().hasAdFreeIap());
                payload.put("playPurchaseToken", adsManager.getEntitlementChecker().getLastPlayPurchaseToken());
                payload.put("playProductId", adsManager.getEntitlementChecker().getLastPlayProductId());
                payload.put("adFreePurchaseToken", adsManager.getEntitlementChecker().getLastAdFreePurchaseToken());
                payload.put("adFreeProductId", adsManager.getEntitlementChecker().getLastAdFreeProductId());
                notifyListeners("entitlementStateChanged", payload);
            }

            @Override
            public void onConsentUpdated(boolean canRequestAds, boolean privacyOptionsRequired, String error) {
                JSObject payload = new JSObject();
                payload.put("canRequestAds", canRequestAds);
                payload.put("privacyOptionsRequired", privacyOptionsRequired);
                if (error != null) payload.put("error", error);
                notifyListeners("consentUpdated", payload);
            }
        });

        adsManager.getInlineAdaptiveBannerManager().setListener(new InlineAdaptiveBannerManager.BannerEventListener() {
            @Override
            public void onBannerLoaded(String bannerId, int widthDp, int heightDp) {
                JSObject payload = new JSObject();
                payload.put("bannerId", bannerId);
                payload.put("loaded", true);
                payload.put("widthDp", widthDp);
                payload.put("heightDp", heightDp);
                notifyListeners("bannerStateChanged", payload);
            }

            @Override
            public void onBannerFailed(String bannerId, String error) {
                JSObject payload = new JSObject();
                payload.put("bannerId", bannerId);
                payload.put("loaded", false);
                payload.put("heightDp", 0);
                payload.put("error", error);
                notifyListeners("bannerStateChanged", payload);
            }

            @Override
            public void onBannerDestroyed(String bannerId) {
                JSObject payload = new JSObject();
                payload.put("bannerId", bannerId);
                payload.put("loaded", false);
                payload.put("heightDp", 0);
                payload.put("destroyed", true);
                notifyListeners("bannerStateChanged", payload);
            }
        });
    }

    @PluginMethod
    public void refreshConsent(PluginCall call) {
        Activity activity = getActivity();
        adsManager.refreshConsent(activity, (canRequestAds, privacyOptionsRequired, error) -> {
            JSObject ret = new JSObject();
            ret.put("canRequestAds", canRequestAds);
            ret.put("privacyOptionsRequired", privacyOptionsRequired);
            if (error != null) ret.put("error", error);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void showPrivacyOptionsForm(PluginCall call) {
        Activity activity = getActivity();
        adsManager.showPrivacyOptionsForm(activity, (canRequestAds, privacyOptionsRequired, error) -> {
            JSObject ret = new JSObject();
            ret.put("canRequestAds", canRequestAds);
            ret.put("privacyOptionsRequired", privacyOptionsRequired);
            if (error != null) ret.put("error", error);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void getConsentStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("canRequestAds", adsManager.getConsentManager().canRequestAds());
        ret.put("privacyOptionsRequired", adsManager.getConsentManager().isPrivacyOptionsRequired());
        ret.put("checked", adsManager.getConsentManager().hasCheckedConsent());
        call.resolve(ret);
    }

    @PluginMethod
    public void syncEntitlementState(PluginCall call) {
        String stateStr = call.getString("state", "UNKNOWN");
        String source = call.getString("source", "web_verification");
        PremiumEntitlementChecker.EntitlementState state;
        try {
            state = PremiumEntitlementChecker.EntitlementState.valueOf(stateStr.toUpperCase());
        } catch (Exception e) {
            state = PremiumEntitlementChecker.EntitlementState.UNKNOWN;
        }

        adsManager.updateBackendVerifiedEntitlement(getActivity(), state, source);

        JSObject ret = new JSObject();
        ret.put("effectiveState", adsManager.getEntitlementChecker().getEffectiveState().name());
        ret.put("canRequestAds", adsManager.getConsentManager().canRequestAds());
        ret.put("hasActiveSubscription", adsManager.getEntitlementChecker().hasActiveSubscription());
        ret.put("hasAdFreeIap", adsManager.getEntitlementChecker().hasAdFreeIap());
        ret.put("playPurchaseToken", adsManager.getEntitlementChecker().getLastPlayPurchaseToken());
        ret.put("playProductId", adsManager.getEntitlementChecker().getLastPlayProductId());
        ret.put("adFreePurchaseToken", adsManager.getEntitlementChecker().getLastAdFreePurchaseToken());
        ret.put("adFreeProductId", adsManager.getEntitlementChecker().getLastAdFreeProductId());
        call.resolve(ret);
    }

    @PluginMethod
    public void refreshPlayBilling(PluginCall call) {
        adsManager.refreshPlayBilling(getActivity(), () -> {
            JSObject ret = new JSObject();
            ret.put("effectiveState", adsManager.getEntitlementChecker().getEffectiveState().name());
            ret.put("isPremiumActive", adsManager.getEntitlementChecker().isPremiumActive());
            ret.put("hasActiveSubscription", adsManager.getEntitlementChecker().hasActiveSubscription());
            ret.put("hasAdFreeIap", adsManager.getEntitlementChecker().hasAdFreeIap());
            ret.put("playPurchaseToken", adsManager.getEntitlementChecker().getLastPlayPurchaseToken());
            ret.put("playProductId", adsManager.getEntitlementChecker().getLastPlayProductId());
            ret.put("adFreePurchaseToken", adsManager.getEntitlementChecker().getLastAdFreePurchaseToken());
            ret.put("adFreeProductId", adsManager.getEntitlementChecker().getLastAdFreeProductId());
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void getPlayBillingCatalog(PluginCall call) {
        adsManager.getEntitlementChecker().queryCatalog(snapshot -> {
            JSObject ret = new JSObject();
            ret.put("billingAvailable", snapshot.billingAvailable);
            ret.put("removeAdsPrice", snapshot.removeAdsPrice);
            ret.put("premiumMonthlyPrice", snapshot.premiumMonthlyPrice);
            ret.put("premiumYearlyPrice", snapshot.premiumYearlyPrice);
            if (snapshot.error != null) {
                ret.put("error", snapshot.error);
            }
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void launchPlayPurchase(PluginCall call) {
        String productId = call.getString("productId", PlayBillingConfig.PRODUCT_REMOVE_ADS);
        String productType = call.getString("productType", "inapp");
        String basePlanId = call.getString("basePlanId", "");

        // Strictly suppress all ads during any Google Play Billing checkout sheet
        adsManager.setProtectedFlow("play_billing", true);

        adsManager.getEntitlementChecker().launchPurchaseFlow(
                getActivity(),
                productId,
                productType,
                basePlanId,
                (success, cancelled, restored, resolvedProductId, purchaseToken, resolvedType, message) -> {
                    adsManager.setProtectedFlow("play_billing", false);
                    if (success) {
                        adsManager.getInterstitialAdManager().clearAndDisable();
                        adsManager.getInlineAdaptiveBannerManager().destroyAll();
                    }
                    JSObject ret = new JSObject();
                    ret.put("success", success);
                    ret.put("cancelled", cancelled);
                    ret.put("restored", restored);
                    ret.put("productId", resolvedProductId);
                    ret.put("purchaseToken", purchaseToken);
                    ret.put("productType", resolvedType);
                    ret.put("message", message);
                    ret.put("effectiveState", adsManager.getEntitlementChecker().getEffectiveState().name());
                    ret.put("hasActiveSubscription", adsManager.getEntitlementChecker().hasActiveSubscription());
                    ret.put("hasAdFreeIap", adsManager.getEntitlementChecker().hasAdFreeIap());
                    call.resolve(ret);
                }
        );
    }

    @PluginMethod
    public void setCurrentScreen(PluginCall call) {
        String screen = call.getString("screen", "home");
        adsManager.setCurrentScreen(screen);
        call.resolve();
    }

    @PluginMethod
    public void setProtectedFlow(PluginCall call) {
        String flow = call.getString("flow", "");
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        adsManager.setProtectedFlow(flow, active);
        call.resolve();
    }

    @PluginMethod
    public void recordAuthTransition(PluginCall call) {
        adsManager.recordAuthTransition();
        call.resolve();
    }

    @PluginMethod
    public void configureFrequency(PluginCall call) {
        Integer minIntervalMs = call.getInt("minIntervalMs", (int) AdMobConfig.DEFAULT_INTERSTITIAL_MIN_INTERVAL_MS);
        Integer maxPerDay = call.getInt("maxPerDay", AdMobConfig.DEFAULT_INTERSTITIAL_MAX_PER_DAY);
        adsManager.configureFrequency(minIntervalMs.longValue(), maxPerDay);
        call.resolve();
    }

    @PluginMethod
    public void getFrequencyStatus(PluginCall call) {
        AdFrequencyManager freq = adsManager.getFrequencyManager();
        AdFrequencyManager.EligibilityResult eligibility = freq.canShowInterstitial();
        JSObject ret = new JSObject();
        ret.put("allowed", eligibility.allowed);
        ret.put("reason", eligibility.reason);
        ret.put("todayShownCount", freq.getTodayShownCount());
        ret.put("maxPerDay", freq.getMaxPerDay());
        ret.put("minIntervalMs", freq.getMinIntervalMs());
        ret.put("millisUntilNextEligible", freq.getMillisUntilNextEligible());
        ret.put("interstitialReady", adsManager.getInterstitialAdManager().isAdReady());
        call.resolve(ret);
    }

    @PluginMethod
    public void preloadInterstitial(PluginCall call) {
        adsManager.tryInitializeMobileAdsAndPreload(getActivity());
        JSObject ret = new JSObject();
        ret.put("ready", adsManager.getInterstitialAdManager().isAdReady());
        call.resolve(ret);
    }

    @PluginMethod
    public void showInterstitialIfEligible(PluginCall call) {
        String screen = call.getString("screen", adsManager.getCurrentScreen());
        String triggerAction = call.getString("triggerAction", "natural_transition");

        adsManager.getInterstitialAdManager().showIfEligible(
                getActivity(),
                screen,
                triggerAction,
                (shown, reason) -> {
                    JSObject ret = new JSObject();
                    ret.put("shown", shown);
                    ret.put("reason", reason);
                    call.resolve(ret);
                }
        );
    }

    @PluginMethod
    public void upsertInlineBanner(PluginCall call) {
        String bannerId = call.getString("bannerId", "default_banner");
        String screen = call.getString("screen", adsManager.getCurrentScreen());
        int widthDp = call.getInt("widthDp", 320);
        int xDp = call.getInt("xDp", 0);
        int yDp = call.getInt("yDp", 0);
        int clipTopDp = call.getInt("clipTopDp", 0);
        int clipBottomDp = call.getInt("clipBottomDp", 0);
        boolean visible = Boolean.TRUE.equals(call.getBoolean("visible", true));

        adsManager.getInlineAdaptiveBannerManager().upsertBanner(
                getActivity(),
                bannerId,
                screen,
                widthDp,
                xDp,
                yDp,
                clipTopDp,
                clipBottomDp,
                visible
        );
        call.resolve();
    }

    @PluginMethod
    public void updateInlineBannerPosition(PluginCall call) {
        String bannerId = call.getString("bannerId", "default_banner");
        int xDp = call.getInt("xDp", 0);
        int yDp = call.getInt("yDp", 0);
        int clipTopDp = call.getInt("clipTopDp", 0);
        int clipBottomDp = call.getInt("clipBottomDp", 0);
        boolean visible = Boolean.TRUE.equals(call.getBoolean("visible", true));

        adsManager.getInlineAdaptiveBannerManager().updatePosition(
                getActivity(),
                bannerId,
                xDp,
                yDp,
                clipTopDp,
                clipBottomDp,
                visible
        );
        call.resolve();
    }

    @PluginMethod
    public void destroyInlineBanner(PluginCall call) {
        String bannerId = call.getString("bannerId", "default_banner");
        adsManager.getInlineAdaptiveBannerManager().destroyBanner(bannerId);
        call.resolve();
    }
}
