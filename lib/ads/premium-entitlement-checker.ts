'use client';

import {
  EntitlementVerificationState,
  PlanTier,
  UserSubscription,
  VerifiedEntitlementResult,
} from '@/types';
import { getNativeAstroAdsPlugin, isNativeAndroidAdsRuntime } from './native-bridge';

export interface VerifyEntitlementParams {
  isAuthHydrated: boolean;
  userId?: string;
  planTier?: PlanTier;
  adFreePurchased?: boolean;
  adFreePurchaseToken?: string;
  subscription?: UserSubscription | null;
}

class PremiumEntitlementCheckerImpl {
  private state: EntitlementVerificationState = 'UNKNOWN';
  private lastVerifiedAt: string | null = null;
  private lastReason = 'not_checked_yet';
  private lastPlayPurchaseToken = '';
  private lastPlayProductId = '';
  private lastAdFreePurchaseToken = '';
  private lastAdFreeProductId = '';
  private lastHasActiveSubscription = false;
  private lastHasAdFreeIap = false;
  private listeners = new Set<(state: EntitlementVerificationState, reason: string) => void>();
  private nativeBound = false;

  private ensureNativeListener() {
    if (this.nativeBound || !isNativeAndroidAdsRuntime()) return;
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) return;

    this.nativeBound = true;
    plugin
      .addListener('entitlementStateChanged', (event) => {
        if (event.playPurchaseToken !== undefined) {
          this.lastPlayPurchaseToken = event.playPurchaseToken || '';
        }
        if (event.playProductId !== undefined) {
          this.lastPlayProductId = event.playProductId || '';
        }
        if (event.adFreePurchaseToken !== undefined) {
          this.lastAdFreePurchaseToken = event.adFreePurchaseToken || '';
        }
        if (event.adFreeProductId !== undefined) {
          this.lastAdFreeProductId = event.adFreeProductId || '';
        }
        if (event.hasActiveSubscription !== undefined) {
          this.lastHasActiveSubscription = Boolean(event.hasActiveSubscription);
        }
        if (event.hasAdFreeIap !== undefined) {
          this.lastHasAdFreeIap = Boolean(event.hasAdFreeIap);
        }
        this.setState(event.state || 'UNKNOWN', event.source || 'native_entitlement_event');
      })
      .catch(() => {
        this.nativeBound = false;
      });
  }

  async verify(params: VerifyEntitlementParams): Promise<VerifiedEntitlementResult> {
    this.ensureNativeListener();

    // Never trust unhydrated client defaults — fail closed to UNKNOWN
    if (!params.isAuthHydrated) {
      this.setState('UNKNOWN', 'auth_hydrating');
      await this.syncNative('UNKNOWN', 'auth_hydrating');
      return {
        state: 'UNKNOWN',
        isPremiumActive: false,
        hasActiveSubscription: false,
        hasAdFreeIap: false,
        reason: 'auth_hydrating',
        verifiedAt: new Date().toISOString(),
      };
    }

    const plugin = getNativeAstroAdsPlugin();
    let playToken = this.lastPlayPurchaseToken;
    let playProductId = this.lastPlayProductId;
    let adFreeToken = params.adFreePurchaseToken || this.lastAdFreePurchaseToken;
    let adFreeProductId = this.lastAdFreeProductId;

    // 1. Check live Google Play Billing (both SUBS & INAPP Remove Ads) when running on Android
    if (plugin) {
      try {
        const playRes = await plugin.refreshPlayBilling();
        playToken = playRes.playPurchaseToken || '';
        playProductId = playRes.playProductId || '';
        adFreeToken = playRes.adFreePurchaseToken || adFreeToken || '';
        adFreeProductId = playRes.adFreeProductId || adFreeProductId || '';

        this.lastPlayPurchaseToken = playToken;
        this.lastPlayProductId = playProductId;
        this.lastAdFreePurchaseToken = adFreeToken;
        this.lastAdFreeProductId = adFreeProductId;
        this.lastHasActiveSubscription = Boolean(playRes.hasActiveSubscription);
        this.lastHasAdFreeIap = Boolean(playRes.hasAdFreeIap);

        if (playRes.isPremiumActive || playRes.effectiveState === 'ACTIVE') {
          const verifiedAt = new Date().toISOString();
          const reason = playRes.hasActiveSubscription
            ? 'google_play_billing_active'
            : 'google_play_remove_ads_active';
          this.lastVerifiedAt = verifiedAt;
          this.setState('ACTIVE', reason);
          await this.syncNative('ACTIVE', reason);
          return {
            state: 'ACTIVE',
            isPremiumActive: true,
            hasActiveSubscription: Boolean(playRes.hasActiveSubscription),
            hasAdFreeIap: Boolean(playRes.hasAdFreeIap),
            reason,
            verifiedAt,
          };
        }
      } catch {
        // Continue to server verification; if server also fails, fail closed to UNKNOWN
      }
    }

    // 2. Verify subscription / Remove Ads IAP / expiry / cancellation / refund status via server endpoint
    try {
      const response = await fetch('/api/subscription/entitlement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          userId: params.userId,
          planTier: params.planTier || 'free',
          adFreePurchased: Boolean(params.adFreePurchased),
          subscription: params.subscription || null,
          playPurchaseToken: playToken || undefined,
          playProductId: playProductId || undefined,
          playAdFreeToken: adFreeToken || undefined,
          playAdFreeProductId: adFreeProductId || undefined,
        }),
      });

      if (!response.ok) {
        this.setState('UNKNOWN', 'server_verification_http_error');
        await this.syncNative('UNKNOWN', 'server_verification_http_error');
        return {
          state: 'UNKNOWN',
          isPremiumActive: false,
          reason: 'server_verification_http_error',
          verifiedAt: new Date().toISOString(),
        };
      }

      const verified = (await response.json()) as VerifiedEntitlementResult;
      const effectiveState: EntitlementVerificationState = verified.state || 'UNKNOWN';
      this.lastVerifiedAt = verified.verifiedAt;
      if (verified.hasActiveSubscription !== undefined) {
        this.lastHasActiveSubscription = verified.hasActiveSubscription;
      }
      if (verified.hasAdFreeIap !== undefined) {
        this.lastHasAdFreeIap = verified.hasAdFreeIap;
      }
      this.setState(effectiveState, verified.reason);
      await this.syncNative(effectiveState, verified.reason);
      return verified;
    } catch {
      // Offline or transient network error: fail closed (never expose Premium or Ad-Free users to ads)
      this.setState('UNKNOWN', 'network_unavailable_fail_closed');
      await this.syncNative('UNKNOWN', 'network_unavailable_fail_closed');
      return {
        state: 'UNKNOWN',
        isPremiumActive: false,
        reason: 'network_unavailable_fail_closed',
        verifiedAt: new Date().toISOString(),
      };
    }
  }

  private async syncNative(state: EntitlementVerificationState, source: string) {
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) return;
    try {
      const res = await plugin.syncEntitlementState({ state, source });
      if (res.effectiveState && res.effectiveState !== this.state) {
        this.setState(res.effectiveState, source);
      }
    } catch {
      // Ignore native bridge error
    }
  }

  private setState(next: EntitlementVerificationState, reason: string) {
    const changed = next !== this.state || reason !== this.lastReason;
    this.state = next;
    this.lastReason = reason;
    if (changed) {
      this.listeners.forEach((cb) => cb(next, reason));
    }
  }

  getState(): EntitlementVerificationState {
    return this.state;
  }

  isPremiumActive(): boolean {
    return this.state === 'ACTIVE';
  }

  isConfirmedFree(): boolean {
    return this.state === 'INACTIVE';
  }

  hasActiveSubscription(): boolean {
    return this.lastHasActiveSubscription;
  }

  hasAdFreeIap(): boolean {
    return this.lastHasAdFreeIap;
  }

  getLastReason(): string {
    return this.lastReason;
  }

  getLastVerifiedAt(): string | null {
    return this.lastVerifiedAt;
  }

  getLastPlayPurchaseToken(): string {
    return this.lastPlayPurchaseToken;
  }

  getLastPlayProductId(): string {
    return this.lastPlayProductId;
  }

  getLastAdFreePurchaseToken(): string {
    return this.lastAdFreePurchaseToken;
  }

  getLastAdFreeProductId(): string {
    return this.lastAdFreeProductId;
  }

  subscribe(listener: (state: EntitlementVerificationState, reason: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const PremiumEntitlementChecker = new PremiumEntitlementCheckerImpl();
