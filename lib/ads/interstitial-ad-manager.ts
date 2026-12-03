'use client';

import { AdMobConfig } from './admob-config';
import { AdFrequencyManager } from './ad-frequency-manager';
import { ConsentManager } from './consent-manager';
import {
  getNativeAstroAdsPlugin,
  InterstitialShowResult,
  isNativeAndroidAdsRuntime,
} from './native-bridge';
import { PremiumEntitlementChecker } from './premium-entitlement-checker';

export interface WebTestInterstitialRequest {
  screenName: string;
  triggerAction: string;
  adUnitId: string;
}

class InterstitialAdManagerImpl {
  private protectedFlowSupplier: () => boolean = () => false;
  private webPreviewRequest: WebTestInterstitialRequest | null = null;
  private webPreviewListeners = new Set<(req: WebTestInterstitialRequest | null) => void>();

  setProtectedFlowSupplier(supplier: () => boolean) {
    this.protectedFlowSupplier = supplier;
  }

  async preloadIfEligible(): Promise<boolean> {
    if (!PremiumEntitlementChecker.isConfirmedFree()) {
      this.dismissWebPreview();
      return false;
    }
    if (!ConsentManager.canRequestAds()) {
      return false;
    }
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) {
      return AdMobConfig.ENABLE_TEST_MODE;
    }
    try {
      const res = await plugin.preloadInterstitial();
      return Boolean(res.ready);
    } catch {
      return false;
    }
  }

  /**
   * Non-blocking attempt to display an interstitial at a natural transition.
   * Never delays navigation or throws if ad isn't ready, offline, or capped.
   */
  async showIfEligible(
    screenName: string,
    triggerAction: string
  ): Promise<InterstitialShowResult> {
    // 1. Strict Premium & UNKNOWN guard
    if (!PremiumEntitlementChecker.isConfirmedFree()) {
      this.dismissWebPreview();
      return { shown: false, reason: 'entitlement_not_free' };
    }

    // 2. UMP consent guard
    if (!ConsentManager.canRequestAds()) {
      return { shown: false, reason: 'consent_not_granted' };
    }

    // 3. Excluded screen & active protected flow guard
    if (AdMobConfig.isScreenExcluded(screenName) || this.protectedFlowSupplier()) {
      return { shown: false, reason: 'screen_or_flow_excluded' };
    }

    // 4. Local frequency pre-check
    const localCheck = AdFrequencyManager.canShowInterstitial();
    if (!localCheck.allowed) {
      return { shown: false, reason: localCheck.reason };
    }

    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) {
      if (!isNativeAndroidAdsRuntime() && AdMobConfig.ENABLE_TEST_MODE) {
        AdFrequencyManager.setAdShowing(true);
        AdFrequencyManager.recordInterstitialShown();
        this.webPreviewRequest = {
          screenName,
          triggerAction,
          adUnitId: AdMobConfig.getInterstitialAdUnitId(),
        };
        this.emitWebPreview();
        return { shown: true, reason: 'web_test_preview_shown' };
      }
      return { shown: false, reason: 'not_native_android' };
    }

    try {
      AdFrequencyManager.setAdShowing(true);
      const result = await plugin.showInterstitialIfEligible({
        screen: screenName,
        triggerAction,
      });
      if (result.shown) {
        AdFrequencyManager.recordInterstitialShown();
      }
      return result;
    } catch {
      return { shown: false, reason: 'native_error_ignored' };
    } finally {
      AdFrequencyManager.setAdShowing(false);
    }
  }

  dismissWebPreview(): void {
    AdFrequencyManager.setAdShowing(false);
    if (this.webPreviewRequest !== null) {
      this.webPreviewRequest = null;
      this.emitWebPreview();
    }
  }

  getWebPreviewRequest(): WebTestInterstitialRequest | null {
    return this.webPreviewRequest;
  }

  subscribeWebPreview(
    listener: (req: WebTestInterstitialRequest | null) => void
  ): () => void {
    this.webPreviewListeners.add(listener);
    return () => {
      this.webPreviewListeners.delete(listener);
    };
  }

  private emitWebPreview(): void {
    this.webPreviewListeners.forEach((cb) => cb(this.webPreviewRequest));
  }
}

export const InterstitialAdManager = new InterstitialAdManagerImpl();
