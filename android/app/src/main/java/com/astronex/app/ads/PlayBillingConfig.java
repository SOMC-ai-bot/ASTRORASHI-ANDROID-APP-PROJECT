package com.astronex.app.ads;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * Centralized Google Play Console Billing configuration for AstroRashi (com.astronex.app).
 * Ensure these Product IDs and Base Plan IDs match your Google Play Console
 * Monetize -> Products -> App products & Subscriptions setup exactly.
 */
public final class PlayBillingConfig {

    private PlayBillingConfig() {
        // Utility constants
    }

    // One-time non-consumable In-App Product ID (Google Play Console -> One-time products)
    public static final String PRODUCT_REMOVE_ADS = "astrorashi_remove_ads";

    // Primary Subscription Product ID (Google Play Console -> Subscriptions)
    public static final String SUB_PREMIUM_ID = "astrorashi_premium";

    // Base Plan IDs inside subscription "astrorashi_premium"
    public static final String BASE_PLAN_MONTHLY = "monthly-plan";
    public static final String BASE_PLAN_YEARLY = "yearly-plan";

    // Optional standalone subscription IDs (supported if created separately in Play Console)
    public static final String SUB_PREMIUM_MONTHLY_ALT = "astrorashi_premium_monthly";
    public static final String SUB_PREMIUM_YEARLY_ALT = "astrorashi_premium_yearly";

    public static final List<String> INAPP_PRODUCT_IDS = Collections.singletonList(
            PRODUCT_REMOVE_ADS
    );

    public static final List<String> SUBS_PRODUCT_IDS = Collections.unmodifiableList(Arrays.asList(
            SUB_PREMIUM_ID,
            SUB_PREMIUM_MONTHLY_ALT,
            SUB_PREMIUM_YEARLY_ALT
    ));
}
