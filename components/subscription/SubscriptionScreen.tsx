'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/state/auth-context';
import { useSubscription } from '@/lib/state/subscription-context';
import { SUBSCRIPTION_PLANS } from '@/lib/subscription/plans';
import { ManageSubscriptionModal } from './ManageSubscriptionModal';
import {
  Crown,
  CheckCircle2,
  Sparkles,
  Shield,
  CreditCard,
  RotateCcw,
  Ban,
  AlertCircle,
} from 'lucide-react';
import { PLAY_BILLING_CONFIG } from '@/lib/subscription/play-billing-config';

interface SubscriptionScreenProps {
  onOpenPricing?: () => void;
}

export const SubscriptionScreen: React.FC<SubscriptionScreenProps> = () => {
  const { user } = useAuth();
  const {
    userSubscription,
    hasAdFree,
    adFreePurchased,
    playCatalog,
    billingNotice,
    clearBillingNotice,
    switchToFreePlan,
    restorePurchases,
    subscribeToPlan,
    purchaseRemoveAds,
  } = useSubscription();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [isProcessingTier, setIsProcessingTier] = useState<string | null>(null);
  const [isPurchasingRemoveAds, setIsPurchasingRemoveAds] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const removeAdsPriceLabel =
    playCatalog?.removeAdsPrice || PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.fallbackFormattedPrice;

  const handleSelectPlan = async (plan: any) => {
    clearBillingNotice();
    setInfoBanner(null);

    if (plan.tier === 'free' || plan.monthlyPrice === 0) {
      switchToFreePlan();
      setSuccessBanner('Switched to Free Tier successfully. No payment needed!');
      setTimeout(() => setSuccessBanner(null), 5000);
      return;
    }

    setIsProcessingTier(plan.tier);
    try {
      const success = await subscribeToPlan(plan.tier, billingCycle, 'GooglePlay');
      if (success) {
        setSuccessBanner(`Congratulations! Your ${plan.name} Celestial Membership is now active with zero ads.`);
        setTimeout(() => setSuccessBanner(null), 6000);
      }
    } catch (err: any) {
      console.error('[Subscription Checkout Error]', err);
    } finally {
      setIsProcessingTier(null);
    }
  };

  const handlePurchaseRemoveAds = async () => {
    clearBillingNotice();
    setInfoBanner(null);
    setIsPurchasingRemoveAds(true);
    try {
      const res = await purchaseRemoveAds('GooglePlay');
      if (res.success) {
        setSuccessBanner(
          res.restored
            ? 'Your Remove Ads Forever purchase has been restored! All advertisements are now disabled.'
            : 'All advertisements have been permanently removed from your account!'
        );
        setTimeout(() => setSuccessBanner(null), 6000);
      }
    } finally {
      setIsPurchasingRemoveAds(false);
    }
  };

  const handleRestorePurchases = async () => {
    clearBillingNotice();
    setInfoBanner(null);
    setIsRestoring(true);
    try {
      const restored = await restorePurchases();
      if (restored) {
        setSuccessBanner('Google Play purchases restored! Your active entitlements are now enabled.');
        setTimeout(() => setSuccessBanner(null), 6000);
      } else {
        setInfoBanner('No active Google Play subscriptions or Remove Ads purchases were found for this account.');
        setTimeout(() => setInfoBanner(null), 5000);
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const handleCancelSub = () => {
    switchToFreePlan();
    setSuccessBanner('Your subscription has been switched to the Free Tier. No recurring payment.');
    setTimeout(() => setSuccessBanner(null), 6000);
  };

  const statusBadgeText = user.isPremium
    ? 'PRO MEMBER'
    : hasAdFree
    ? 'AD-FREE ACTIVE'
    : 'FREE TIER ACTIVE';

  const currentPlanLabel = user.isPremium
    ? 'Pro Astrologer Member (Zero Ads)'
    : hasAdFree
    ? 'Free Tier • Ads Permanently Removed'
    : 'Free Standard Tier';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', paddingBottom: '90px' }}>
      <ManageSubscriptionModal
        isOpen={isManageModalOpen}
        onClose={() => setIsManageModalOpen(false)}
        onOpenPricing={() => setIsManageModalOpen(false)}
      />

      {/* Success Notification */}
      {successBanner && (
        <div
          style={{
            padding: '14px 20px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(16, 185, 129, 0.2)',
            border: '1px solid #10B981',
            color: '#34D399',
            fontSize: '13.5px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Error / Billing Notice */}
      {(billingNotice || infoBanner) && (
        <div
          style={{
            padding: '14px 20px',
            borderRadius: 'var(--radius-md)',
            background: billingNotice ? 'rgba(239, 68, 68, 0.14)' : 'rgba(59, 130, 246, 0.14)',
            border: billingNotice ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid rgba(59, 130, 246, 0.45)',
            color: billingNotice ? '#FCA5A5' : '#93C5FD',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertCircle size={17} />
            <span>{billingNotice || infoBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              clearBillingNotice();
              setInfoBanner(null);
            }}
            style={{ background: 'none', border: 'none', color: 'inherit', fontSize: '12px', cursor: 'pointer', fontWeight: 700 }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Header Banner */}
      <div
        style={{
          borderRadius: '16px',
          padding: '36px 28px',
          background: 'radial-gradient(ellipse at 50% 0%, rgba(124, 58, 237, 0.3) 0%, rgba(14, 9, 28, 0.98) 75%)',
          border: '1px solid rgba(168, 85, 247, 0.35)',
          boxShadow: '0 20px 60px -10px rgba(0, 0, 0, 0.9)',
          position: 'relative',
          overflow: 'hidden',
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Badge variant={hasAdFree ? 'gold' : 'surface'} size="sm" dot>
            {statusBadgeText}
          </Badge>
          {user.email && (
            <span style={{ fontSize: '12px', color: '#DDD6FE', fontWeight: 600 }}>
              Account: {user.email}
            </span>
          )}
        </div>

        <h2
          style={{
            fontFamily: 'var(--font-display), serif',
            fontSize: '34px',
            fontWeight: 900,
            color: '#FFFFFF',
            letterSpacing: '0.02em',
            marginBottom: '10px',
          }}
        >
          Manage Your Celestial Membership
        </h2>

        <p style={{ fontSize: '14px', color: '#A79BBF', maxWidth: '620px', margin: '0 auto 24px', lineHeight: 1.6 }}>
          Go completely ad-free with a one-time Remove Ads pass, or unlock all 33+ certified tools, reports, and unlimited AI consultations with Premium.
        </p>

        {/* Current Status Capsule */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '16px',
            padding: '12px 24px',
            borderRadius: 'var(--radius-full)',
            background: 'rgba(8, 5, 18, 0.85)',
            border: hasAdFree ? '1.5px solid #10B981' : '1px solid rgba(168, 85, 247, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crown size={18} color={hasAdFree ? '#FBBF24' : '#71648A'} />
            <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#FFFFFF' }}>
              Current Plan: {currentPlanLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsManageModalOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#C084FC',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Billing &amp; Receipts
          </button>

          {user.isPremium && (
            <button
              type="button"
              onClick={handleCancelSub}
              style={{
                background: 'none',
                border: 'none',
                color: '#F87171',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              {userSubscription?.paymentMethod === 'Google Play Billing' ? 'Reset Local Preview' : 'Cancel Subscription'}
            </button>
          )}
        </div>
      </div>

      {/* 2. Remove Ads Forever (One-Time Google Play In-App Purchase) */}
      <Card
        variant="gradient"
        style={{
          padding: '24px 26px',
          borderRadius: '16px',
          border: adFreePurchased
            ? '1.5px solid rgba(16, 185, 129, 0.55)'
            : '1.5px solid rgba(56, 189, 248, 0.4)',
          background: 'linear-gradient(135deg, rgba(14, 24, 42, 0.94) 0%, rgba(15, 12, 28, 0.96) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: '1 1 320px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: adFreePurchased ? 'rgba(16, 185, 129, 0.16)' : 'rgba(56, 189, 248, 0.14)',
              border: adFreePurchased ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(56, 189, 248, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Ban size={22} color={adFreePurchased ? '#34D399' : '#38BDF8'} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF', margin: 0 }}>
                Remove All Ads Forever
              </h3>
              <Badge variant={adFreePurchased ? 'green' : 'gold'} size="sm">
                {adFreePurchased ? 'PURCHASED' : 'ONE-TIME IN-APP PURCHASE'}
              </Badge>
            </div>
            <p style={{ fontSize: '13px', color: '#CBD5E1', margin: '6px 0 0', lineHeight: 1.55 }}>
              Pay once via Google Play to permanently remove all Interstitial and Inline Adaptive Banner advertisements while keeping your Free tools. (Already included free with any Premium subscription.)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '26px', fontWeight: 900, color: '#FFFFFF', lineHeight: 1 }}>
              {removeAdsPriceLabel}
            </div>
            <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '3px' }}>
              One-time • Lifetime
            </div>
          </div>

          {user.isPremium ? (
            <Button variant="outline" disabled>
              Included in Premium
            </Button>
          ) : adFreePurchased ? (
            <Button variant="outline" disabled style={{ borderColor: '#10B981', color: '#34D399' }}>
              ✓ Ads Permanently Removed
            </Button>
          ) : (
            <Button
              variant="blue"
              loading={isPurchasingRemoveAds}
              disabled={isProcessingTier !== null || isPurchasingRemoveAds}
              onClick={handlePurchaseRemoveAds}
            >
              {isPurchasingRemoveAds ? 'Opening Play Store...' : `Remove Ads (${removeAdsPriceLabel})`}
            </Button>
          )}
        </div>
      </Card>

      {/* 3. Billing Cycle Toggle */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            background: 'rgba(15, 12, 28, 0.95)',
            padding: '6px',
            borderRadius: 'var(--radius-full)',
            border: '1.5px solid rgba(245, 158, 11, 0.35)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
          }}
        >
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            style={{
              padding: '10px 24px',
              borderRadius: 'var(--radius-full)',
              border: 'none',
              background: billingCycle === 'monthly' ? 'linear-gradient(135deg, #FF6A00 0%, #FF8533 100%)' : 'transparent',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: billingCycle === 'monthly' ? '0 2px 10px rgba(255, 106, 0, 0.4)' : 'none',
            }}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            style={{
              padding: '10px 24px',
              borderRadius: 'var(--radius-full)',
              border: 'none',
              background: billingCycle === 'yearly' ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)' : 'transparent',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: billingCycle === 'yearly' ? '0 2px 12px rgba(16, 185, 129, 0.4)' : 'none',
            }}
          >
            <span>Yearly (Save Up To 30%)</span>
            <span style={{ fontSize: '10px', background: 'rgba(0,0,0,0.3)', padding: '2px 8px', borderRadius: '10px', fontWeight: 900 }}>
              BEST VALUE
            </span>
          </button>
        </div>
        <span style={{ fontSize: '11.5px', color: '#CBD5E1' }}>
          {billingCycle === 'yearly'
            ? `Yearly billing: Premium ${playCatalog?.premiumYearlyPrice || '₹499'}/yr (Save 30%)`
            : `Monthly billing: Premium ${playCatalog?.premiumMonthlyPrice || '₹59'}/mo (Flexible cancel anytime)`}
        </span>
      </div>

      {/* 4. Subscription Plans Comparison Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '20px' }}>
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = (plan.tier === 'free' && !user.isPremium) || (plan.tier !== 'free' && user.isPremium);
          const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
          const displayPrice =
            plan.tier === 'premium' && playCatalog?.billingAvailable
              ? billingCycle === 'yearly'
                ? playCatalog.premiumYearlyPrice || `₹${price}`
                : playCatalog.premiumMonthlyPrice || `₹${price}`
              : `₹${price}`;

          const monthlyEquivalent = plan.monthlyPrice * 12;
          const yearlySavings = billingCycle === 'yearly' && plan.monthlyPrice > 0 ? monthlyEquivalent - plan.yearlyPrice : 0;
          const percentageSavings =
            billingCycle === 'yearly' && plan.monthlyPrice > 0
              ? Math.round(((monthlyEquivalent - plan.yearlyPrice) / monthlyEquivalent) * 100)
              : 0;

          return (
            <Card
              key={plan.id}
              variant={plan.isPopular ? 'gradient' : 'glass'}
              style={{
                padding: '28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                borderRadius: '12px',
                border: plan.isPopular
                  ? '1.5px solid #FF6A00'
                  : '1px solid rgba(168, 85, 247, 0.25)',
                position: 'relative',
              }}
            >
              {plan.isPopular && (
                <div
                  style={{
                    position: 'absolute',
                    top: '-12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'linear-gradient(135deg, #FF6A00 0%, #FF8533 100%)',
                    color: '#FFFFFF',
                    padding: '3px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                  }}
                >
                  MOST POPULAR CHOICE
                </div>
              )}

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#FFFFFF', fontFamily: 'var(--font-display)' }}>
                    {plan.name}
                  </h3>
                  {isCurrent && (
                    <Badge variant="gold" size="sm">
                      Active Plan
                    </Badge>
                  )}
                </div>

                <div style={{ marginBottom: '18px' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                    <span style={{ fontSize: '32px', fontWeight: 900, color: '#FFFFFF' }}>
                      {displayPrice}
                    </span>
                    <span style={{ fontSize: '13px', color: '#A79BBF' }}>
                      /{billingCycle === 'yearly' ? 'year' : 'month'}
                    </span>
                    {percentageSavings > 0 && (
                      <span
                        style={{
                          background: 'rgba(16, 185, 129, 0.2)',
                          color: '#34D399',
                          border: '1px solid #10B981',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 800,
                          marginLeft: '4px',
                        }}
                      >
                        {percentageSavings}% OFF
                      </span>
                    )}
                  </div>
                  {yearlySavings > 0 && (
                    <div style={{ fontSize: '11.5px', color: '#FBBF24', marginTop: '4px', fontWeight: 700 }}>
                      ✦ Save ₹{yearlySavings} ({percentageSavings}% discount) compared to monthly
                    </div>
                  )}
                  <p style={{ fontSize: '12.5px', color: '#DDD6FE', marginTop: '6px', lineHeight: 1.45 }}>
                    {plan.subtitle}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
                  {plan.features.map((feature, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <CheckCircle2 size={16} color="#34D399" style={{ marginTop: '2px', flexShrink: 0 }} />
                      <span style={{ fontSize: '12.5px', color: '#E4DCF9', lineHeight: 1.4 }}>
                        {feature}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                {isCurrent ? (
                  <Button variant="outline" fullWidth disabled>
                    Current Active Tier
                  </Button>
                ) : (
                  <Button
                    variant={plan.isPopular ? 'primary' : 'glass'}
                    fullWidth
                    loading={isProcessingTier === plan.tier}
                    disabled={isProcessingTier !== null || isPurchasingRemoveAds}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    <span>
                      {plan.tier === 'free'
                        ? 'Switch to Free'
                        : isProcessingTier === plan.tier
                        ? 'Activating Plan...'
                        : 'Upgrade & Activate Now'}
                    </span>
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Restore Purchases Row */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<RotateCcw size={14} />}
          loading={isRestoring}
          disabled={isRestoring}
          onClick={handleRestorePurchases}
        >
          {isRestoring ? 'Checking Google Play Purchases...' : 'Restore Google Play Purchases (Subscriptions & Remove Ads)'}
        </Button>
      </div>

      {/* 5. Real Payment Security Guarantee */}
      <div
        style={{
          padding: '20px',
          borderRadius: '12px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Shield size={24} color="#34D399" />
          <div>
            <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#FFFFFF' }}>Google Play Billing</h4>
            <p style={{ fontSize: '11.5px', color: '#A79BBF' }}>Secure Play Store checkout with easy subscription management &amp; restore.</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <CreditCard size={24} color="#FBBF24" />
          <div>
            <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#FFFFFF' }}>UPI, Cards &amp; Play Balance</h4>
            <p style={{ fontSize: '11.5px', color: '#A79BBF' }}>Supports UPI, Google Pay, cards, and Play gift balances seamlessly.</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Sparkles size={24} color="#C084FC" />
          <div>
            <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#FFFFFF' }}>Instant Ad Removal</h4>
            <p style={{ fontSize: '11.5px', color: '#A79BBF' }}>Remove Ads &amp; Premium entitlements activate immediately upon purchase.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
