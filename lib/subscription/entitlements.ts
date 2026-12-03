import {
  EntitlementKey,
  EntitlementVerificationState,
  SubscriptionPlan,
  UserProfile,
  UserSubscription,
} from '@/types';
import { getPlanByTier, SUBSCRIPTION_PLANS } from './plans';
import { canAccessSpecialist as checkSpecialistAccess, getSpecialistById } from '../specialists/config';

export function resolveSubscriptionEntitlementState(
  user: UserProfile,
  subscription: UserSubscription | null,
  isAuthHydrated: boolean
): EntitlementVerificationState {
  if (!isAuthHydrated) return 'UNKNOWN';

  if (subscription && subscription.tier !== 'free') {
    if (subscription.status === 'refunded' || subscription.status === 'expired' || subscription.status === 'past_due') {
      return 'INACTIVE';
    }
    const renewalMs = subscription.renewalDate ? Date.parse(subscription.renewalDate) : NaN;
    const endOfRenewalMs =
      !Number.isNaN(renewalMs) && subscription.renewalDate.length === 10
        ? renewalMs + 86_400_000 - 1
        : renewalMs;
    if (!Number.isNaN(endOfRenewalMs) && endOfRenewalMs < Date.now()) {
      return 'INACTIVE';
    }
    if (subscription.status === 'active' || subscription.status === 'trialing' || subscription.status === 'cancelled') {
      return 'ACTIVE';
    }
  }

  if (user.planTier === 'premium' || user.planTier === 'basic' || user.isPremium) {
    return 'ACTIVE';
  }
  return 'INACTIVE';
}

export function getUserPlan(user: UserProfile): SubscriptionPlan {
  const tier = user.planTier === 'premium' || user.isPremium ? 'premium' : 'free';
  return getPlanByTier(tier);
}

export function getUserEntitlements(user: UserProfile): EntitlementKey[] {
  const plan = getUserPlan(user);
  return plan.entitlements;
}

export function canUse(user: UserProfile, entitlement: EntitlementKey): boolean {
  const entitlements = getUserEntitlements(user);
  return entitlements.includes(entitlement);
}

export function canAccessSpecialist(user: UserProfile, specialistId: string): boolean {
  return checkSpecialistAccess(user, specialistId);
}

// Backward-compatible alias
export function canAccessConsultant(user: UserProfile, consultantId: string): boolean {
  return checkSpecialistAccess(user, consultantId);
}

export function getConsultationDurationLimit(user: UserProfile): number | null {
  const plan = getUserPlan(user);
  // Returns number in seconds (e.g. 1200 for 20 mins) or null if unlimited
  if (plan.consultationDurationLimitMinutes !== null) {
    return plan.consultationDurationLimitMinutes * 60;
  }
  return null;
}
