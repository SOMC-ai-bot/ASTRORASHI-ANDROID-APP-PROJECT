'use client';

import {
  EntitlementVerificationState,
  PlanTier,
  UserSubscription,
  VerifiedEntitlementResult,
} from '@/types';
import { AdMobConfig } from './admob-config';
import { AdFrequencyManager } from './ad-frequency-manager';
import { ConsentManager } from './consent-manager';
import { InterstitialAdManager } from './interstitial-ad-manager';
import {
  getNativeAstroAdsPlugin,
  isNativeAndroidAdsRuntime,
} from './native-bridge';
import { PremiumEntitlementChecker } from './premium-entitlement-checker';

class AdsManagerImpl {
  private currentScreen = 'home';
  private protectedFlows = new Set<string>();
  private stateListeners = new Set<() => void>();
  private initialized = false;

  constructor() {
    InterstitialAdManager.setProtectedFlowSupplier(() => this.hasProtectedFlow());

    PremiumEntitlementChecker.subscribe(() => {
      this.notifyListeners();
    });
    ConsentManager.subscribe(() => {
      this.notifyListeners();
    });
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (isNativeAndroidAdsRuntime()) {
      await ConsentManager.syncFromNative();
      await ConsentManager.refreshConsent();
    }
    this.notifyListeners();
  }

  async syncEntitlement(params: {
    isAuthHydrated: boolean;
    userId?: string;
    planTier?: PlanTier;
    adFreePurchased?: boolean;
    adFreePurchaseToken?: string;
    subscription?: UserSubscription | null;
  }): Promise<VerifiedEntitlementResult> {
    const res = await PremiumEntitlementChecker.verify(params);
    if (res.state === 'INACTIVE' && ConsentManager.canRequestAds()) {
      await InterstitialAdManager.preloadIfEligible();
    }
    this.notifyListeners();
    return res;
  }

  setCurrentScreen(screenName: string): void {
    const normalized = (screenName || 'home').trim().toLowerCase();
    if (this.currentScreen === normalized) return;
    this.currentScreen = normalized;

    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      plugin.setCurrentScreen({ screen: normalized }).catch(() => {});
    }
    this.notifyListeners();
  }

  setProtectedFlow(flowName: string, active: boolean): void {
    if (!flowName) return;
    const key = flowName.trim().toLowerCase();
    const hadKey = this.protectedFlows.has(key);

    if (active && !hadKey) {
      this.protectedFlows.add(key);
    } else if (!active && hadKey) {
      this.protectedFlows.delete(key);
    } else {
      return;
    }

    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      plugin.setProtectedFlow({ flow: key, active }).catch(() => {});
    }
    this.notifyListeners();
  }

  recordAuthTransition(): void {
    AdFrequencyManager.recordAuthTransition();
  }

  hasProtectedFlow(): boolean {
    return this.protectedFlows.size > 0;
  }

  isScreenExcluded(screenName?: string): boolean {
    return AdMobConfig.isScreenExcluded(screenName || this.currentScreen);
  }

  getEntitlementState(): EntitlementVerificationState {
    return PremiumEntitlementChecker.getState();
  }

  isWebTestPreviewMode(): boolean {
    return !isNativeAndroidAdsRuntime() && AdMobConfig.ENABLE_TEST_MODE;
  }

  canDisplayAdsOnScreen(screenName?: string): boolean {
    const target = (screenName || this.currentScreen).trim().toLowerCase();
    if (!isNativeAndroidAdsRuntime() && !AdMobConfig.ENABLE_TEST_MODE) return false;
    if (!PremiumEntitlementChecker.isConfirmedFree()) return false;
    if (!ConsentManager.canRequestAds()) return false;
    if (this.hasProtectedFlow()) return false;
    if (AdMobConfig.isScreenExcluded(target)) return false;
    return true;
  }

  canDisplayInlineBannerOnScreen(screenName: string): boolean {
    return (
      this.canDisplayAdsOnScreen(screenName) &&
      AdMobConfig.isBannerScreenEligible(screenName)
    );
  }

  async showInterstitialAfterCompletion(
    screenName: string,
    triggerAction: string
  ) {
    return InterstitialAdManager.showIfEligible(screenName, triggerAction);
  }

  subscribe(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyListeners() {
    this.stateListeners.forEach((cb) => cb());
  }
}

export const AdsManager = new AdsManagerImpl();
