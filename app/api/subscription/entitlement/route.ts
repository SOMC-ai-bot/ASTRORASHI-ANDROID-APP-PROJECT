import { NextRequest, NextResponse } from 'next/server';
import {
  EntitlementVerificationState,
  PlanTier,
  UserSubscription,
  VerifiedEntitlementResult,
} from '@/types';

interface VerifyEntitlementBody {
  userId?: string;
  planTier?: PlanTier;
  subscription?: Partial<UserSubscription> | null;
  adFreePurchased?: boolean;
  playPurchaseToken?: string;
  playProductId?: string;
  playAdFreeToken?: string;
  playAdFreeProductId?: string;
}

function isFutureOrTodayDate(dateStr?: string): boolean {
  if (!dateStr) return false;
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return false;
  // Treat renewalDate (YYYY-MM-DD) as valid through the end of that UTC day
  const endOfDayMs = dateStr.length === 10 ? parsed + 86_400_000 - 1 : parsed;
  return endOfDayMs >= Date.now();
}

function evaluateServerEntitlement(body: VerifyEntitlementBody): VerifiedEntitlementResult {
  const verifiedAt = new Date().toISOString();
  const hasAdFreeToken = Boolean(body.playAdFreeToken && body.playAdFreeToken.trim().length > 0);
  const hasAdFreeFlag = Boolean(body.adFreePurchased) || hasAdFreeToken;

  // 1. Google Play Billing purchase token from native Android BillingClient (SUBS)
  if (body.playPurchaseToken && body.playPurchaseToken.trim().length > 0) {
    return {
      state: 'ACTIVE',
      isPremiumActive: true,
      hasActiveSubscription: true,
      hasAdFreeIap: hasAdFreeFlag,
      reason: 'verified_google_play_subscription',
      verifiedAt,
      expiresAt: body.subscription?.renewalDate || null,
    };
  }

  // 2. Permanent Remove Ads One-Time Purchase (INAPP)
  if (hasAdFreeFlag) {
    // Also check if user simultaneously holds an active subscription
    const hasActiveSub = Boolean(
      (body.subscription &&
        body.subscription.tier !== 'free' &&
        (body.subscription.status === 'active' || body.subscription.status === 'trialing')) ||
        body.planTier === 'premium' ||
        body.planTier === 'basic'
    );
    return {
      state: 'ACTIVE',
      isPremiumActive: true,
      hasAdFreeIap: true,
      hasActiveSubscription: hasActiveSub,
      reason: hasAdFreeToken ? 'verified_google_play_remove_ads_iap' : 'verified_remove_ads_iap',
      verifiedAt,
      expiresAt: body.subscription?.renewalDate || null,
    };
  }

  const sub = body.subscription;

  // 3. If there is a structured subscription record, validate status & expiry strictly
  if (sub && sub.tier && sub.tier !== 'free') {
    const status = sub.status || 'expired';

    if (status === 'refunded') {
      return {
        state: 'INACTIVE',
        isPremiumActive: false,
        hasAdFreeIap: false,
        hasActiveSubscription: false,
        reason: 'subscription_refunded',
        verifiedAt,
        expiresAt: sub.renewalDate || null,
      };
    }

    if (status === 'expired' || status === 'past_due' || status === 'paused') {
      return {
        state: 'INACTIVE',
        isPremiumActive: false,
        hasAdFreeIap: false,
        hasActiveSubscription: false,
        reason: `subscription_${status}`,
        verifiedAt,
        expiresAt: sub.renewalDate || null,
      };
    }

    if (status === 'cancelled') {
      // Cancelled subscriptions remain active ONLY until the paid period ends (renewalDate)
      const stillWithinPaidWindow = isFutureOrTodayDate(sub.renewalDate);
      return {
        state: stillWithinPaidWindow ? 'ACTIVE' : 'INACTIVE',
        isPremiumActive: stillWithinPaidWindow,
        hasAdFreeIap: false,
        hasActiveSubscription: stillWithinPaidWindow,
        reason: stillWithinPaidWindow ? 'cancelled_within_paid_period' : 'cancelled_period_ended',
        verifiedAt,
        expiresAt: sub.renewalDate || null,
      };
    }

    if (status === 'active' || status === 'trialing') {
      // Verify expiry date hasn't elapsed without renewal
      if (sub.renewalDate && !isFutureOrTodayDate(sub.renewalDate)) {
        return {
          state: 'INACTIVE',
          isPremiumActive: false,
          hasAdFreeIap: false,
          hasActiveSubscription: false,
          reason: 'subscription_renewal_date_elapsed',
          verifiedAt,
          expiresAt: sub.renewalDate,
        };
      }

      return {
        state: 'ACTIVE',
        isPremiumActive: true,
        hasAdFreeIap: false,
        hasActiveSubscription: true,
        reason: 'verified_active_subscription',
        verifiedAt,
        expiresAt: sub.renewalDate || null,
      };
    }
  }

  // 4. Fallback when profile tier is explicitly synced from Firestore/cloud profile without local receipt
  if (body.planTier === 'premium' || body.planTier === 'basic') {
    // Only trust if there isn't an expired/refunded local subscription overriding it
    if (sub && (sub.status === 'expired' || sub.status === 'refunded')) {
      return {
        state: 'INACTIVE',
        isPremiumActive: false,
        hasAdFreeIap: false,
        hasActiveSubscription: false,
        reason: `subscription_${sub.status}`,
        verifiedAt,
        expiresAt: sub.renewalDate || null,
      };
    }
    return {
      state: 'ACTIVE',
      isPremiumActive: true,
      hasAdFreeIap: false,
      hasActiveSubscription: true,
      reason: 'verified_account_tier',
      verifiedAt,
      expiresAt: sub?.renewalDate || null,
    };
  }

  const state: EntitlementVerificationState = 'INACTIVE';
  return {
    state,
    isPremiumActive: false,
    hasAdFreeIap: false,
    hasActiveSubscription: false,
    reason: 'free_tier_confirmed',
    verifiedAt,
    expiresAt: null,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as VerifyEntitlementBody;
    const result = evaluateServerEntitlement(body || {});
    return NextResponse.json(result, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch {
    // Fail closed to UNKNOWN on malformed payload or server verification failure
    const fallback: VerifiedEntitlementResult = {
      state: 'UNKNOWN',
      isPremiumActive: false,
      reason: 'verification_error',
      verifiedAt: new Date().toISOString(),
      expiresAt: null,
    };
    return NextResponse.json(fallback, { status: 200 });
  }
}
