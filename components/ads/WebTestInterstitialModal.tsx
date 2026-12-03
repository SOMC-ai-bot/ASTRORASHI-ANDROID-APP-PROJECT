'use client';

import React, { useEffect, useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import {
  InterstitialAdManager,
  WebTestInterstitialRequest,
} from '@/lib/ads/interstitial-ad-manager';
import { isNativeAndroidAdsRuntime } from '@/lib/ads/native-bridge';
import { useSubscription } from '@/lib/state/subscription-context';

/**
 * Browser / AI Studio Preview Test Interstitial Overlay.
 * Never mounts on native Android (where genuine Google Mobile Ads InterstitialAd executes)
 * and never mounts for Premium / UNKNOWN users.
 */
export const WebTestInterstitialModal: React.FC = () => {
  const { entitlementState } = useSubscription();
  const [request, setRequest] = useState<WebTestInterstitialRequest | null>(() =>
    InterstitialAdManager.getWebPreviewRequest()
  );

  useEffect(() => {
    if (isNativeAndroidAdsRuntime()) return;
    return InterstitialAdManager.subscribeWebPreview(setRequest);
  }, []);

  useEffect(() => {
    if (entitlementState !== 'INACTIVE' && request) {
      InterstitialAdManager.dismissWebPreview();
    }
  }, [entitlementState, request]);

  if (isNativeAndroidAdsRuntime() || !request || entitlementState !== 'INACTIVE') {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Google AdMob Test Interstitial Advertisement"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100000,
        backgroundColor: 'rgba(5, 6, 8, 0.94)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#101722',
          border: '1px solid rgba(249, 115, 22, 0.45)',
          borderRadius: '18px',
          padding: '24px',
          boxShadow: '0 24px 70px rgba(0, 0, 0, 0.85)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 800,
                backgroundColor: '#FBBF24',
                color: '#050608',
                padding: '2px 7px',
                borderRadius: '4px',
              }}
            >
              TEST AD
            </span>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Advertisement
            </span>
          </div>

          <button
            type="button"
            onClick={() => InterstitialAdManager.dismissWebPreview()}
            aria-label="Close test advertisement"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#FFFFFF' }}>
            Google AdMob Interstitial Preview
          </h3>
          <p style={{ margin: 0, fontSize: '13px', color: '#CBD5E1', lineHeight: 1.55 }}>
            Displayed at a natural transition for a verified Free user ({request.screenName} &rarr; {request.triggerAction}), subject to the 5-minute cooldown and 3/day cap.
          </p>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: '12px',
              color: '#94A3B8',
            }}
          >
            Interstitial Test Ad Unit: <code style={{ color: '#FDBA74' }}>{request.adUnitId}</code>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingTop: '6px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#38BDF8' }}>
            <ShieldCheck size={14} /> Premium users never see ads
          </span>
          <button
            type="button"
            onClick={() => InterstitialAdManager.dismissWebPreview()}
            style={{
              padding: '9px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
