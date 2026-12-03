package com.astronex.app.ads;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Centralized Google AdMob configuration for AstroRashi (com.astronex.app).
 * Keeps official Google test ad unit IDs separate from production placeholders
 * so switching to production IDs before Play Store release requires changing only this file.
 */
public final class AdMobConfig {

    private AdMobConfig() {
        // Utility config class
    }

    /**
     * Keep true during development so ONLY official Google Test Ad Unit IDs are used.
     * Set to false and populate PROD_* IDs only when preparing a production store build.
     */
    public static final boolean ENABLE_TEST_MODE = true;

    // Official Google AdMob Test App ID (must also match @string/admob_app_id in AndroidManifest.xml)
    public static final String TEST_APP_ID = "ca-app-pub-3940256099942544~3347511713";

    // Official Google AdMob Test Ad Unit IDs (supplied in requirements)
    public static final String TEST_INTERSTITIAL_AD_UNIT_ID = "ca-app-pub-3940256099942544/1033173712";
    public static final String TEST_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID = "ca-app-pub-3940256099942544/9214589741";

    // Production placeholders (replace only when releasing with ENABLE_TEST_MODE = false)
    public static final String PROD_APP_ID = "REPLACE_WITH_PRODUCTION_ADMOB_APP_ID";
    public static final String PROD_INTERSTITIAL_AD_UNIT_ID = "REPLACE_WITH_PRODUCTION_INTERSTITIAL_AD_UNIT_ID";
    public static final String PROD_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID = "REPLACE_WITH_PRODUCTION_INLINE_BANNER_AD_UNIT_ID";

    // Default configurable interstitial frequency caps
    public static final long DEFAULT_INTERSTITIAL_MIN_INTERVAL_MS = 5L * 60L * 1000L; // 5 minutes
    public static final int DEFAULT_INTERSTITIAL_MAX_PER_DAY = 3;

    // Safety windows: never show interstitials on launch or right after login/registration
    public static final long POST_LAUNCH_GRACE_PERIOD_MS = 30L * 1000L; // 30 seconds
    public static final long POST_AUTH_GRACE_PERIOD_MS = 60L * 1000L;   // 60 seconds

    /**
     * Screens & flows where NO advertisements (neither banners nor interstitials) may ever appear.
     */
    public static final Set<String> EXCLUDED_SCREENS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            "ai",
            "ai_chat",
            "consultants",
            "specialist_chat",
            "subscription",
            "pricing",
            "payment",
            "checkout",
            "billing",
            "upgrade",
            "manage_subscription",
            "auth",
            "login",
            "register",
            "charts",
            "charts_loading",
            "matching",
            "matching_active",
            "pdf_export",
            "birth_chart_download",
            "dashboard" // No unexpected ads on dashboard navigation
    )));

    /**
     * Screens eligible for Inline Adaptive Banners (when user is verified Free).
     */
    public static final Set<String> BANNER_ELIGIBLE_SCREENS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            "reports",
            "report_viewer",
            "tools",
            "learn",
            "panchang"
    )));

    public static String getAppId() {
        return ENABLE_TEST_MODE ? TEST_APP_ID : PROD_APP_ID;
    }

    public static String getInterstitialAdUnitId() {
        return ENABLE_TEST_MODE ? TEST_INTERSTITIAL_AD_UNIT_ID : PROD_INTERSTITIAL_AD_UNIT_ID;
    }

    public static String getInlineAdaptiveBannerAdUnitId() {
        return ENABLE_TEST_MODE ? TEST_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID : PROD_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID;
    }

    public static boolean isScreenExcluded(String screenName) {
        if (screenName == null) return true;
        return EXCLUDED_SCREENS.contains(screenName.trim().toLowerCase());
    }

    public static boolean isBannerScreenEligible(String screenName) {
        if (screenName == null) return false;
        String normalized = screenName.trim().toLowerCase();
        return !isScreenExcluded(normalized) && BANNER_ELIGIBLE_SCREENS.contains(normalized);
    }
}
