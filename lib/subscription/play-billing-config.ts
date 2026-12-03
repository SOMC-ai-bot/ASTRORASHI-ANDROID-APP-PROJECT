/**
 * Centralized Google Play Console product identifiers and fallback pricing
 * for AstroRashi (com.astronex.app).
 *
 * Keep these IDs synchronized with:
 * 1. android/app/src/main/java/com/astronex/app/ads/PlayBillingConfig.java
 * 2. Google Play Console -> Monetize -> Products (One-time products & Subscriptions)
 */
export const PLAY_BILLING_CONFIG = {
  ANDROID_PACKAGE_NAME: 'com.astronex.app',

  REMOVE_ADS_PRODUCT: {
    productId: 'astrorashi_remove_ads',
    productType: 'inapp' as const,
    name: 'Remove Ads Forever',
    subtitle: 'Permanent ad removal across all AstroRashi screens (One-Time Purchase)',
    fallbackPrice: 149,
    currency: '₹' as const,
    fallbackFormattedPrice: '₹149',
  },

  PREMIUM_SUBSCRIPTION: {
    productId: 'astrorashi_premium',
    productType: 'subs' as const,
    monthlyBasePlanId: 'monthly-plan',
    yearlyBasePlanId: 'yearly-plan',
    altMonthlyProductId: 'astrorashi_premium_monthly',
    altYearlyProductId: 'astrorashi_premium_yearly',
    fallbackMonthlyPrice: 59,
    fallbackYearlyPrice: 499,
    currency: '₹' as const,
    fallbackMonthlyFormatted: '₹59',
    fallbackYearlyFormatted: '₹499',
  },
} as const;
