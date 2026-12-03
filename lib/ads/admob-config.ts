/**
 * Centralized Google AdMob configuration (TypeScript side, mirroring Android AdMobConfig.java).
 * Keeps official Google Test Ad Unit IDs isolated from production placeholders.
 */
export const AdMobConfig = {
  /**
   * Keep true during development so ONLY official Google Test Ad Unit IDs are used.
   * Switch to false only when supplying verified production IDs for store release.
   */
  ENABLE_TEST_MODE: true,

  // Official Google AdMob Test App & Ad Unit IDs
  TEST_APP_ID: 'ca-app-pub-3940256099942544~3347511713',
  TEST_INTERSTITIAL_AD_UNIT_ID: 'ca-app-pub-3940256099942544/1033173712',
  TEST_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID: 'ca-app-pub-3940256099942544/9214589741',

  // Production placeholders (replace only when releasing with ENABLE_TEST_MODE = false)
  PROD_APP_ID: 'REPLACE_WITH_PRODUCTION_ADMOB_APP_ID',
  PROD_INTERSTITIAL_AD_UNIT_ID: 'REPLACE_WITH_PRODUCTION_INTERSTITIAL_AD_UNIT_ID',
  PROD_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID: 'REPLACE_WITH_PRODUCTION_INLINE_BANNER_AD_UNIT_ID',

  // Configurable Interstitial Frequency Caps
  DEFAULT_INTERSTITIAL_MIN_INTERVAL_MS: 5 * 60 * 1000, // 5 minutes
  DEFAULT_INTERSTITIAL_MAX_PER_DAY: 3,

  // Safety windows
  POST_LAUNCH_GRACE_PERIOD_MS: 30 * 1000, // Never on launch
  POST_AUTH_GRACE_PERIOD_MS: 60 * 1000,   // Never right after login/register

  // Screens & flows where NO ads may ever appear
  EXCLUDED_SCREENS: new Set<string>([
    'ai',
    'ai_chat',
    'consultants',
    'specialist_chat',
    'subscription',
    'pricing',
    'payment',
    'checkout',
    'billing',
    'upgrade',
    'manage_subscription',
    'auth',
    'login',
    'register',
    'charts',
    'charts_loading',
    'matching',
    'matching_active',
    'pdf_export',
    'birth_chart_download',
    'dashboard',
  ]),

  // Scrollable screens eligible for Inline Adaptive Banners (for verified Free users only)
  BANNER_ELIGIBLE_SCREENS: new Set<string>([
    'reports',
    'report_viewer',
    'tools',
    'learn',
    'panchang',
  ]),

  getInterstitialAdUnitId(): string {
    return this.ENABLE_TEST_MODE
      ? this.TEST_INTERSTITIAL_AD_UNIT_ID
      : this.PROD_INTERSTITIAL_AD_UNIT_ID;
  },

  getInlineAdaptiveBannerAdUnitId(): string {
    return this.ENABLE_TEST_MODE
      ? this.TEST_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID
      : this.PROD_INLINE_ADAPTIVE_BANNER_AD_UNIT_ID;
  },

  isScreenExcluded(screen?: string | null): boolean {
    if (!screen) return true;
    return this.EXCLUDED_SCREENS.has(screen.trim().toLowerCase());
  },

  isBannerScreenEligible(screen?: string | null): boolean {
    if (!screen) return false;
    const normalized = screen.trim().toLowerCase();
    return !this.isScreenExcluded(normalized) && this.BANNER_ELIGIBLE_SCREENS.has(normalized);
  },
} as const;
