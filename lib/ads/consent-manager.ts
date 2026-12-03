'use client';

import { AdMobConfig } from './admob-config';
import {
  ConsentStatusResult,
  getNativeAstroAdsPlugin,
  isNativeAndroidAdsRuntime,
} from './native-bridge';

class ConsentManagerImpl {
  private canRequest = !isNativeAndroidAdsRuntime() && AdMobConfig.ENABLE_TEST_MODE;
  private privacyRequired = false;
  private checked = !isNativeAndroidAdsRuntime() && AdMobConfig.ENABLE_TEST_MODE;
  private listeners = new Set<(status: ConsentStatusResult) => void>();
  private nativeListenerBound = false;

  private ensureNativeListener() {
    if (this.nativeListenerBound || !isNativeAndroidAdsRuntime()) return;
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) return;

    this.nativeListenerBound = true;
    plugin
      .addListener('consentUpdated', (event) => {
        this.canRequest = Boolean(event.canRequestAds);
        this.privacyRequired = Boolean(event.privacyOptionsRequired);
        this.checked = true;
        this.emit();
      })
      .catch(() => {
        this.nativeListenerBound = false;
      });
  }

  async refreshConsent(): Promise<ConsentStatusResult> {
    this.ensureNativeListener();
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) {
      // In web preview with ENABLE_TEST_MODE, allow test ad previews; in production web, stay disabled
      const allowWebPreview = AdMobConfig.ENABLE_TEST_MODE;
      this.canRequest = allowWebPreview;
      this.privacyRequired = false;
      this.checked = true;
      this.emit();
      return { canRequestAds: allowWebPreview, privacyOptionsRequired: false, checked: true };
    }

    try {
      const res = await plugin.refreshConsent();
      this.canRequest = Boolean(res.canRequestAds);
      this.privacyRequired = Boolean(res.privacyOptionsRequired);
      this.checked = true;
      this.emit();
      return { ...res, checked: true };
    } catch {
      return {
        canRequestAds: this.canRequest,
        privacyOptionsRequired: this.privacyRequired,
        checked: this.checked,
      };
    }
  }

  async syncFromNative(): Promise<ConsentStatusResult> {
    this.ensureNativeListener();
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) {
      const allowWebPreview = AdMobConfig.ENABLE_TEST_MODE;
      return { canRequestAds: allowWebPreview, privacyOptionsRequired: false, checked: true };
    }
    try {
      const res = await plugin.getConsentStatus();
      this.canRequest = Boolean(res.canRequestAds);
      this.privacyRequired = Boolean(res.privacyOptionsRequired);
      this.checked = Boolean(res.checked);
      this.emit();
      return res;
    } catch {
      return {
        canRequestAds: this.canRequest,
        privacyOptionsRequired: this.privacyRequired,
        checked: this.checked,
      };
    }
  }

  async showPrivacyOptionsForm(): Promise<ConsentStatusResult> {
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) {
      return { canRequestAds: false, privacyOptionsRequired: false, checked: true };
    }
    try {
      const res = await plugin.showPrivacyOptionsForm();
      this.canRequest = Boolean(res.canRequestAds);
      this.privacyRequired = Boolean(res.privacyOptionsRequired);
      this.checked = true;
      this.emit();
      return res;
    } catch {
      return {
        canRequestAds: this.canRequest,
        privacyOptionsRequired: this.privacyRequired,
        checked: this.checked,
      };
    }
  }

  canRequestAds(): boolean {
    return this.canRequest;
  }

  isPrivacyOptionsRequired(): boolean {
    return this.privacyRequired;
  }

  subscribe(listener: (status: ConsentStatusResult) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    const snapshot: ConsentStatusResult = {
      canRequestAds: this.canRequest,
      privacyOptionsRequired: this.privacyRequired,
      checked: this.checked,
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }
}

export const ConsentManager = new ConsentManagerImpl();
