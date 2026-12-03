'use client';

import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { EntitlementVerificationState } from '@/types';

export interface ConsentStatusResult {
  canRequestAds: boolean;
  privacyOptionsRequired: boolean;
  checked?: boolean;
  error?: string;
}

export interface EntitlementSyncResult {
  effectiveState: EntitlementVerificationState;
  canRequestAds?: boolean;
  isPremiumActive?: boolean;
  hasActiveSubscription?: boolean;
  hasAdFreeIap?: boolean;
  playPurchaseToken?: string;
  playProductId?: string;
  adFreePurchaseToken?: string;
  adFreeProductId?: string;
}

export interface PlayBillingCatalogResult {
  billingAvailable: boolean;
  removeAdsPrice?: string;
  premiumMonthlyPrice?: string;
  premiumYearlyPrice?: string;
  error?: string;
}

export interface PlayPurchaseResult {
  success: boolean;
  cancelled?: boolean;
  restored?: boolean;
  productId?: string;
  purchaseToken?: string;
  productType?: string;
  message?: string;
  effectiveState?: EntitlementVerificationState;
  hasActiveSubscription?: boolean;
  hasAdFreeIap?: boolean;
}

export interface InterstitialShowResult {
  shown: boolean;
  reason: string;
}

export interface FrequencyStatusResult {
  allowed: boolean;
  reason: string;
  todayShownCount: number;
  maxPerDay: number;
  minIntervalMs: number;
  millisUntilNextEligible: number;
  interstitialReady: boolean;
}

export interface BannerStateEvent {
  bannerId: string;
  loaded: boolean;
  widthDp?: number;
  heightDp: number;
  error?: string;
  destroyed?: boolean;
}

export interface AstroAdsPluginInterface {
  refreshConsent(): Promise<ConsentStatusResult>;
  showPrivacyOptionsForm(): Promise<ConsentStatusResult>;
  getConsentStatus(): Promise<ConsentStatusResult>;
  syncEntitlementState(options: {
    state: EntitlementVerificationState;
    source: string;
  }): Promise<EntitlementSyncResult>;
  refreshPlayBilling(): Promise<EntitlementSyncResult>;
  getPlayBillingCatalog(): Promise<PlayBillingCatalogResult>;
  launchPlayPurchase(options: {
    productId: string;
    productType: 'inapp' | 'subs';
    basePlanId?: string;
  }): Promise<PlayPurchaseResult>;
  setCurrentScreen(options: { screen: string }): Promise<void>;
  setProtectedFlow(options: { flow: string; active: boolean }): Promise<void>;
  recordAuthTransition(): Promise<void>;
  configureFrequency(options: { minIntervalMs: number; maxPerDay: number }): Promise<void>;
  getFrequencyStatus(): Promise<FrequencyStatusResult>;
  preloadInterstitial(): Promise<{ ready: boolean }>;
  showInterstitialIfEligible(options: {
    screen: string;
    triggerAction: string;
  }): Promise<InterstitialShowResult>;
  upsertInlineBanner(options: {
    bannerId: string;
    screen: string;
    widthDp: number;
    xDp: number;
    yDp: number;
    clipTopDp: number;
    clipBottomDp: number;
    visible: boolean;
  }): Promise<void>;
  updateInlineBannerPosition(options: {
    bannerId: string;
    xDp: number;
    yDp: number;
    clipTopDp: number;
    clipBottomDp: number;
    visible: boolean;
  }): Promise<void>;
  destroyInlineBanner(options: { bannerId: string }): Promise<void>;
  addListener(
    eventName: 'bannerStateChanged',
    listenerFunc: (event: BannerStateEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'entitlementStateChanged',
    listenerFunc: (event: {
      state: EntitlementVerificationState;
      source: string;
      hasActiveSubscription?: boolean;
      hasAdFreeIap?: boolean;
      playPurchaseToken?: string;
      playProductId?: string;
      adFreePurchaseToken?: string;
      adFreeProductId?: string;
    }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'consentUpdated',
    listenerFunc: (event: ConsentStatusResult) => void
  ): Promise<PluginListenerHandle>;
}

const AstroAdsPlugin = registerPlugin<AstroAdsPluginInterface>('AstroAds');

export function isNativeAndroidAdsRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function getNativeAstroAdsPlugin(): AstroAdsPluginInterface | null {
  if (!isNativeAndroidAdsRuntime()) return null;
  return AstroAdsPlugin;
}
