'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  BillingCycle,
  BillingInvoice,
  EntitlementKey,
  EntitlementVerificationState,
  PaymentMethodType,
  PlanTier,
  SubscriptionPlan,
  UserSubscription,
} from '@/types';
import { useAuth } from './auth-context';
import { getPlanByTier } from '../subscription/plans';
import {
  canAccessConsultant,
  canUse,
  getConsultationDurationLimit,
  getUserPlan,
} from '../subscription/entitlements';
import { paymentProvider } from '../subscription/payment-provider';
import { PLAY_BILLING_CONFIG } from '../subscription/play-billing-config';
import { AdsManager } from '@/lib/ads/ads-manager';
import { PremiumEntitlementChecker } from '@/lib/ads/premium-entitlement-checker';
import {
  getNativeAstroAdsPlugin,
  isNativeAndroidAdsRuntime,
  PlayBillingCatalogResult,
} from '@/lib/ads/native-bridge';

interface PurchaseActionResult {
  success: boolean;
  cancelled?: boolean;
  restored?: boolean;
  error?: string;
}

interface SubscriptionContextType {
  currentPlan: SubscriptionPlan;
  userSubscription: UserSubscription | null;
  billingHistory: BillingInvoice[];
  entitlementState: EntitlementVerificationState;
  isVerifyingEntitlement: boolean;
  hasAdFree: boolean;
  adFreePurchased: boolean;
  playCatalog: PlayBillingCatalogResult | null;
  billingNotice: string | null;
  clearBillingNotice: () => void;
  isUpgradeModalOpen: boolean;
  requiredFeatureName: string | null;
  openUpgradeModal: (featureName?: string) => void;
  closeUpgradeModal: () => void;
  subscribeToPlan: (
    tier: PlanTier,
    cycle: BillingCycle,
    method: PaymentMethodType
  ) => Promise<boolean>;
  purchaseRemoveAds: (method?: PaymentMethodType) => Promise<PurchaseActionResult>;
  cancelSubscription: () => void;
  switchToFreePlan: () => void;
  restorePurchases: () => Promise<boolean>;
  verifyEntitlement: () => Promise<EntitlementVerificationState>;
  canAccess: (key: EntitlementKey) => boolean;
  canAccessPersona: (consultantId: string) => boolean;
  consultationDurationLimit: number | null;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

const STORAGE_SUB_KEY = 'astronex_active_sub_v2';
const STORAGE_INVOICES_KEY = 'astronex_invoices_v2';

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isAuthHydrated, updatePlan, updateUserProfile } = useAuth();

  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(null);
  const [subHydrated, setSubHydrated] = useState(false);
  const [billingHistory, setBillingHistory] = useState<BillingInvoice[]>([]);
  const [entitlementState, setEntitlementState] = useState<EntitlementVerificationState>('UNKNOWN');
  const [isVerifyingEntitlement, setIsVerifyingEntitlement] = useState(true);
  const [playCatalog, setPlayCatalog] = useState<PlayBillingCatalogResult | null>(null);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [requiredFeatureName, setRequiredFeatureName] = useState<string | null>(null);

  const clearBillingNotice = useCallback(() => setBillingNotice(null), []);

  // Initialize subscription from localStorage
  useEffect(() => {
    try {
      const savedSub = localStorage.getItem(STORAGE_SUB_KEY);
      if (savedSub) {
        setUserSubscription(JSON.parse(savedSub));
      }
      const savedInvoices = localStorage.getItem(STORAGE_INVOICES_KEY);
      if (savedInvoices) {
        setBillingHistory(JSON.parse(savedInvoices));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubHydrated(true);
    }
  }, []);

  // Fetch Google Play Console localized catalog prices on Android
  useEffect(() => {
    if (!isNativeAndroidAdsRuntime()) return;
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) return;

    plugin
      .getPlayBillingCatalog()
      .then((catalog) => {
        setPlayCatalog(catalog);
      })
      .catch(() => {});
  }, []);

  const verifyEntitlement = useCallback(async (): Promise<EntitlementVerificationState> => {
    if (!isAuthHydrated || !subHydrated) {
      setEntitlementState('UNKNOWN');
      return 'UNKNOWN';
    }

    setIsVerifyingEntitlement(true);
    try {
      const result = await AdsManager.syncEntitlement({
        isAuthHydrated: isAuthHydrated && subHydrated,
        userId: user.id,
        planTier: user.planTier,
        adFreePurchased: Boolean(user.adFreePurchased),
        adFreePurchaseToken: user.adFreePurchaseToken,
        subscription: userSubscription,
      });

      setEntitlementState(result.state);

      // Handle confirmed expiry / refund: downgrade stale local entitlements cleanly
      if (result.state === 'INACTIVE') {
        if (user.isPremium || user.planTier !== 'free') {
          if (userSubscription && userSubscription.status !== 'refunded' && userSubscription.status !== 'expired') {
            const expiredSub: UserSubscription = {
              ...userSubscription,
              status: 'expired',
              autoRenew: false,
              updatedAt: new Date().toISOString(),
            };
            setUserSubscription(expiredSub);
            try {
              localStorage.setItem(STORAGE_SUB_KEY, JSON.stringify(expiredSub));
            } catch {}
          }
          updatePlan('free');
        }
        if (user.adFreePurchased) {
          updateUserProfile({
            adFreePurchased: false,
            adFreeProductId: undefined,
            adFreePurchaseToken: undefined,
          });
        }
      } else if (result.state === 'ACTIVE') {
        if (result.hasActiveSubscription && user.planTier === 'free') {
          const activeTier: PlanTier =
            userSubscription?.tier && userSubscription.tier !== 'free'
              ? userSubscription.tier
              : 'premium';
          updatePlan(activeTier);
        }
        if (result.hasAdFreeIap && !user.adFreePurchased) {
          updateUserProfile({
            adFreePurchased: true,
            adFreeProductId:
              PremiumEntitlementChecker.getLastAdFreeProductId() ||
              PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId,
            adFreePurchaseToken:
              PremiumEntitlementChecker.getLastAdFreePurchaseToken() || undefined,
            adFreePurchasedAt: new Date().toISOString(),
          });
        }
      }

      return result.state;
    } finally {
      setIsVerifyingEntitlement(false);
    }
  }, [
    isAuthHydrated,
    subHydrated,
    user.id,
    user.planTier,
    user.isPremium,
    user.adFreePurchased,
    user.adFreePurchaseToken,
    userSubscription,
    updatePlan,
    updateUserProfile,
  ]);

  // Verify entitlement whenever auth/subscription hydrates or updates
  useEffect(() => {
    void verifyEntitlement();
  }, [verifyEntitlement]);

  // Reset in-memory subscription & billing cache when user signs out or deletes account
  useEffect(() => {
    if (!isAuthHydrated || !subHydrated) return;
    if (!isAuthenticated && !user.id) {
      setUserSubscription(null);
      setBillingHistory([]);
      setEntitlementState('INACTIVE');
      void AdsManager.syncEntitlement({
        isAuthHydrated: true,
        userId: '',
        planTier: 'free',
        adFreePurchased: false,
        subscription: null,
      });
    }
  }, [isAuthHydrated, subHydrated, isAuthenticated, user.id]);

  // Subscribe to native Play Billing / server entitlement updates
  useEffect(() => {
    return PremiumEntitlementChecker.subscribe((nextState) => {
      setEntitlementState(nextState);
    });
  }, []);

  const currentPlan = getUserPlan(user);
  const adFreePurchased = Boolean(user.adFreePurchased);
  const hasAdFree = Boolean(
    user.isPremium ||
      user.planTier === 'premium' ||
      user.planTier === 'basic' ||
      adFreePurchased
  );

  const openUpgradeModal = (featureName?: string) => {
    setRequiredFeatureName(featureName || null);
    setIsUpgradeModalOpen(true);
  };

  const closeUpgradeModal = () => {
    setIsUpgradeModalOpen(false);
    setRequiredFeatureName(null);
  };

  const switchToFreePlan = () => {
    setUserSubscription(null);
    try {
      localStorage.removeItem(STORAGE_SUB_KEY);
    } catch (e) {
      console.error(e);
    }
    updatePlan('free');
  };

  const subscribeToPlan = async (
    tier: PlanTier,
    cycle: BillingCycle,
    method: PaymentMethodType
  ): Promise<boolean> => {
    if (tier === 'free') {
      switchToFreePlan();
      return true;
    }

    const plan = getPlanByTier(tier);
    const amount = cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    if (amount === 0) {
      switchToFreePlan();
      return true;
    }

    setBillingNotice(null);
    AdsManager.setProtectedFlow('payment_flow', true);
    try {
      const plugin = getNativeAstroAdsPlugin();

      // Native Android path: use genuine Google Play Billing Subscriptions flow
      if (plugin) {
        const basePlanId =
          cycle === 'yearly'
            ? PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.yearlyBasePlanId
            : PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.monthlyBasePlanId;

        const playRes = await plugin.launchPlayPurchase({
          productId: PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.productId,
          productType: 'subs',
          basePlanId,
        });

        if (!playRes.success) {
          if (!playRes.cancelled && playRes.message) {
            setBillingNotice(playRes.message);
          }
          return false;
        }

        const now = new Date();
        const renewalDays = cycle === 'yearly' ? 365 : 30;
        const renewalDate = new Date(now.getTime() + renewalDays * 86400000)
          .toISOString()
          .split('T')[0];

        const newSub: UserSubscription = {
          id: `sub_play_${Date.now()}`,
          userId: user.id || 'usr_play',
          tier,
          billingCycle: cycle,
          status: 'active',
          startDate: now.toISOString().split('T')[0],
          renewalDate,
          autoRenew: true,
          currency: '₹',
          amount,
          paymentMethod: 'Google Play Billing',
          playPurchaseToken: playRes.purchaseToken || undefined,
          playProductId: playRes.productId || PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.productId,
          verifiedAt: now.toISOString(),
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        };

        const invoice: BillingInvoice = {
          id: `inv_play_${Date.now()}`,
          transactionId: playRes.purchaseToken || `gp_${Date.now()}`,
          date: now.toISOString().split('T')[0],
          planName: `AstroRashi ${plan.name} (${cycle === 'yearly' ? 'Annual' : 'Monthly'} • Google Play)`,
          amount,
          currency: '₹',
          status: 'Paid',
          invoiceNumber: 'GP-' + Math.floor(100000 + Math.random() * 900000),
        };

        const updatedHistory = [invoice, ...billingHistory];
        setUserSubscription(newSub);
        setBillingHistory(updatedHistory);
        setEntitlementState('ACTIVE');

        try {
          localStorage.setItem(STORAGE_SUB_KEY, JSON.stringify(newSub));
          localStorage.setItem(STORAGE_INVOICES_KEY, JSON.stringify(updatedHistory));
        } catch (e) {
          console.error(e);
        }

        updatePlan(tier);
        await AdsManager.syncEntitlement({
          isAuthHydrated: true,
          userId: user.id,
          planTier: tier,
          adFreePurchased: Boolean(user.adFreePurchased),
          adFreePurchaseToken: user.adFreePurchaseToken,
          subscription: newSub,
        });
        return true;
      }

      // Web preview / browser checkout path
      const session = await paymentProvider.createCheckoutSession({
        userId: user.id,
        tier,
        billingCycle: cycle,
        method,
      });

      const verification = await paymentProvider.verifyPayment(session.transactionId);
      if (verification.success) {
        const now = new Date();
        const renewalDays = cycle === 'yearly' ? 365 : 30;
        const renewalDate = new Date(now.getTime() + renewalDays * 86400000)
          .toISOString()
          .split('T')[0];

        const newSub: UserSubscription = {
          ...verification.subscription,
          tier,
          billingCycle: cycle,
          amount: cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice,
          renewalDate,
          paymentMethod: method === 'UPI' ? 'UPI (Google Pay / PhonePe)' : `${method} Payment`,
          verifiedAt: now.toISOString(),
        };

        const invoice: BillingInvoice = {
          ...verification.invoice,
          planName: `AstroRashi ${plan.name} (${cycle === 'yearly' ? 'Annual' : 'Monthly'})`,
          amount: newSub.amount,
        };

        const updatedHistory = [invoice, ...billingHistory];

        setUserSubscription(newSub);
        setBillingHistory(updatedHistory);
        setEntitlementState('ACTIVE');

        try {
          localStorage.setItem(STORAGE_SUB_KEY, JSON.stringify(newSub));
          localStorage.setItem(STORAGE_INVOICES_KEY, JSON.stringify(updatedHistory));
        } catch (e) {
          console.error(e);
        }

        updatePlan(tier);

        await AdsManager.syncEntitlement({
          isAuthHydrated: true,
          userId: user.id,
          planTier: tier,
          adFreePurchased: Boolean(user.adFreePurchased),
          adFreePurchaseToken: user.adFreePurchaseToken,
          subscription: newSub,
        });

        return true;
      }

      return false;
    } finally {
      AdsManager.setProtectedFlow('payment_flow', false);
    }
  };

  const purchaseRemoveAds = async (
    method: PaymentMethodType = 'GooglePlay'
  ): Promise<PurchaseActionResult> => {
    setBillingNotice(null);
    AdsManager.setProtectedFlow('payment_flow', true);

    try {
      const plugin = getNativeAstroAdsPlugin();
      let resolvedToken = '';
      let resolvedProductId: string = PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId;
      let restored = false;

      if (plugin) {
        const playRes = await plugin.launchPlayPurchase({
          productId: PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId,
          productType: 'inapp',
        });

        if (!playRes.success) {
          if (!playRes.cancelled && playRes.message) {
            setBillingNotice(playRes.message);
          }
          return {
            success: false,
            cancelled: Boolean(playRes.cancelled),
            error: playRes.message,
          };
        }

        resolvedToken = playRes.purchaseToken || '';
        resolvedProductId = playRes.productId || resolvedProductId;
        restored = Boolean(playRes.restored);
      }

      const receipt = await paymentProvider.createRemoveAdsReceipt({
        userId: user.id,
        method: plugin ? 'GooglePlay' : method,
        playPurchaseToken: resolvedToken || undefined,
        playProductId: resolvedProductId,
      });

      const updatedHistory = [receipt.invoice, ...billingHistory];
      setBillingHistory(updatedHistory);
      setEntitlementState('ACTIVE');

      try {
        localStorage.setItem(STORAGE_INVOICES_KEY, JSON.stringify(updatedHistory));
      } catch (e) {
        console.error(e);
      }

      const purchasedAt = new Date().toISOString();
      updateUserProfile({
        adFreePurchased: true,
        adFreeProductId: receipt.productId,
        adFreePurchaseToken: receipt.purchaseToken,
        adFreePurchasedAt: purchasedAt,
      });

      await AdsManager.syncEntitlement({
        isAuthHydrated: true,
        userId: user.id,
        planTier: user.planTier,
        adFreePurchased: true,
        adFreePurchaseToken: receipt.purchaseToken,
        subscription: userSubscription,
      });

      return { success: true, restored };
    } catch (err: any) {
      const message = err?.message || 'Unable to process Remove Ads purchase.';
      setBillingNotice(message);
      return { success: false, error: message };
    } finally {
      AdsManager.setProtectedFlow('payment_flow', false);
    }
  };

  const cancelSubscription = () => {
    if (!userSubscription) return;
    const updated: UserSubscription = {
      ...userSubscription,
      status: 'cancelled',
      autoRenew: false,
      cancelDate: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString(),
    };
    setUserSubscription(updated);
    try {
      localStorage.setItem(STORAGE_SUB_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const restorePurchases = async (): Promise<boolean> => {
    const plugin = getNativeAstroAdsPlugin();
    if (plugin) {
      try {
        const playRes = await plugin.refreshPlayBilling();
        if (playRes.hasActiveSubscription) {
          updatePlan('premium');
        }
        if (playRes.hasAdFreeIap) {
          updateUserProfile({
            adFreePurchased: true,
            adFreeProductId:
              playRes.adFreeProductId || PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId,
            adFreePurchaseToken: playRes.adFreePurchaseToken || undefined,
            adFreePurchasedAt: user.adFreePurchasedAt || new Date().toISOString(),
          });
        }
        if (playRes.hasActiveSubscription || playRes.hasAdFreeIap || playRes.effectiveState === 'ACTIVE') {
          setEntitlementState('ACTIVE');
          return true;
        }
      } catch {
        // Fall through to verifyEntitlement
      }
    }

    const verifiedState = await verifyEntitlement();
    if (verifiedState === 'ACTIVE') {
      if (PremiumEntitlementChecker.hasActiveSubscription()) {
        const targetTier: PlanTier =
          userSubscription?.tier && userSubscription.tier !== 'free'
            ? userSubscription.tier
            : 'premium';
        updatePlan(targetTier);
      }
      if (PremiumEntitlementChecker.hasAdFreeIap() && !user.adFreePurchased) {
        updateUserProfile({
          adFreePurchased: true,
          adFreeProductId:
            PremiumEntitlementChecker.getLastAdFreeProductId() ||
            PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId,
          adFreePurchaseToken:
            PremiumEntitlementChecker.getLastAdFreePurchaseToken() || undefined,
        });
      }
      return true;
    }
    return false;
  };

  const canAccess = (key: EntitlementKey): boolean => {
    return canUse(user, key);
  };

  const canAccessPersona = (consultantId: string): boolean => {
    return canAccessConsultant(user, consultantId);
  };

  const consultationDurationLimit = getConsultationDurationLimit(user);

  return (
    <SubscriptionContext.Provider
      value={{
        currentPlan,
        userSubscription,
        billingHistory,
        entitlementState,
        isVerifyingEntitlement,
        hasAdFree,
        adFreePurchased,
        playCatalog,
        billingNotice,
        clearBillingNotice,
        isUpgradeModalOpen,
        requiredFeatureName,
        openUpgradeModal,
        closeUpgradeModal,
        subscribeToPlan,
        purchaseRemoveAds,
        cancelSubscription,
        switchToFreePlan,
        restorePurchases,
        verifyEntitlement,
        canAccess,
        canAccessPersona,
        consultationDurationLimit,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }
  return ctx;
}
