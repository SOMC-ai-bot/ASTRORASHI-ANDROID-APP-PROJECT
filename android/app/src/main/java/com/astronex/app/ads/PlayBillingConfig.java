package com.astronex.app.ads;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Centralized Google Play Console Billing configuration for AstroRashi (com.astronex.app).
 * Ensure these Product IDs and Base Plan IDs match your Google Play Console
 * Monetize -> Products -> One-time products & Subscriptions setup exactly.
 */
public final class PlayBillingConfig {

    private PlayBillingConfig() {
        // Utility constants
    }

    // Non-consumable One-Time In-App Product ID (Google Play Console -> One-time products)
    public static final String PRODUCT_REMOVE_ADS = "astrorashi_remove_ads";

    // Consumable One-Time In-App Product IDs for Expert Astrologer 15-min Consultations
    public static final String PRODUCT_CONSULT_RADHAKANT = "astrorashi_consult_radhakant";
    public static final String PRODUCT_CONSULT_MEENAKSHI = "astrorashi_consult_meenakshi";
    public static final String PRODUCT_CONSULT_SOMNATH = "astrorashi_consult_somnath";
    public static final String PRODUCT_CONSULT_DEVENDRA = "astrorashi_consult_devendra";

    // Primary Subscription Product ID (Google Play Console -> Subscriptions)
    public static final String SUB_PREMIUM_ID = "astrorashi_premium";

    // Base Plan IDs inside subscription "astrorashi_premium"
    public static final String BASE_PLAN_MONTHLY = "monthly-plan";
    public static final String BASE_PLAN_YEARLY = "yearly-plan";

    // Optional standalone subscription IDs (supported if created separately in Play Console)
    public static final String SUB_PREMIUM_MONTHLY_ALT = "astrorashi_premium_monthly";
    public static final String SUB_PREMIUM_YEARLY_ALT = "astrorashi_premium_yearly";

    public static final List<String> INAPP_PRODUCT_IDS = Collections.unmodifiableList(Arrays.asList(
            PRODUCT_REMOVE_ADS,
            PRODUCT_CONSULT_RADHAKANT,
            PRODUCT_CONSULT_MEENAKSHI,
            PRODUCT_CONSULT_SOMNATH,
            PRODUCT_CONSULT_DEVENDRA
    ));

    public static final Set<String> CONSUMABLE_PRODUCT_IDS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            PRODUCT_CONSULT_RADHAKANT,
            PRODUCT_CONSULT_MEENAKSHI,
            PRODUCT_CONSULT_SOMNATH,
            PRODUCT_CONSULT_DEVENDRA
    )));

    public static final List<String> SUBS_PRODUCT_IDS = Collections.unmodifiableList(Arrays.asList(
            SUB_PREMIUM_ID,
            SUB_PREMIUM_MONTHLY_ALT,
            SUB_PREMIUM_YEARLY_ALT
    ));

    public static boolean isConsumableProduct(String productId) {
        return productId != null && CONSUMABLE_PRODUCT_IDS.contains(productId);
    }

    public static boolean isKnownProductId(String productId) {
        if (productId == null) return false;
        return INAPP_PRODUCT_IDS.contains(productId) || SUBS_PRODUCT_IDS.contains(productId);
    }
}
