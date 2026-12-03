'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { AdMobConfig } from '@/lib/ads/admob-config';
import { AdsManager } from '@/lib/ads/ads-manager';
import {
  getNativeAstroAdsPlugin,
  isNativeAndroidAdsRuntime,
} from '@/lib/ads/native-bridge';
import { useSubscription } from '@/lib/state/subscription-context';

interface InlineAdaptiveBannerProps {
  /** Eligible scrollable screen key (e.g., 'reports', 'report_viewer', 'tools', 'learn', 'panchang') */
  screen: 'reports' | 'report_viewer' | 'tools' | 'learn' | 'panchang';
  /** Optional unique suffix when placed in a sub-view */
  slotKey?: string;
  /** Optional wrapper className (e.g., 'no-print') */
  className?: string;
}

/**
 * Scroll-synchronized Google AdMob Inline Adaptive Banner component.
 *
 * Guarantees:
 * - Renders ONLY when verified entitlementState === 'INACTIVE' (Free user),
 *   consent allows ads, screen is eligible, and no protected flow/modal is open.
 * - On native Android, mounts genuine AdSize.getCurrentOrientationInlineAdaptiveBannerAdSize AdView
 *   clipped strictly between TopBar and BottomNav.
 * - In web/browser preview with ENABLE_TEST_MODE = true, renders a dynamically sized AdMob
 *   Test Ad Inline Adaptive Banner preview so Free-user placements can be verified directly in preview.
 * - Immediately collapses to 0px / null if Premium is active, entitlement is UNKNOWN,
 *   offline, or ad load fails (never leaves blank ad boxes).
 */
export const InlineAdaptiveBanner: React.FC<InlineAdaptiveBannerProps> = ({
  screen,
  slotKey = 'main',
  className = '',
}) => {
  const reactId = useId();
  const bannerId = `inline_${screen}_${slotKey}_${reactId.replace(/[:]/g, '')}`;
  const slotRef = useRef<HTMLDivElement | null>(null);
  const webPreviewContainerRef = useRef<HTMLDivElement | null>(null);

  const { entitlementState } = useSubscription();
  const [eligible, setEligible] = useState(false);
  const [loadedHeightDp, setLoadedHeightDp] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const [webMeasuredWidth, setWebMeasuredWidth] = useState(320);

  const isNative = isNativeAndroidAdsRuntime();
  const isWebTestPreview = !isNative && AdMobConfig.ENABLE_TEST_MODE;

  // Evaluate eligibility whenever subscription verification, consent, or protected flows change
  useEffect(() => {
    const evaluate = () => {
      const canShow =
        entitlementState === 'INACTIVE' &&
        AdsManager.canDisplayInlineBannerOnScreen(screen);
      setEligible(canShow);
      if (!canShow) {
        setLoadedHeightDp(0);
      }
    };

    evaluate();
    return AdsManager.subscribe(evaluate);
  }, [entitlementState, screen]);

  // Dynamically measure container width in web preview for authentic adaptive sizing
  useEffect(() => {
    if (!isWebTestPreview || !eligible || !webPreviewContainerRef.current) return;
    const node = webPreviewContainerRef.current;

    const updateWidth = () => {
      const w = Math.floor(node.getBoundingClientRect().width);
      if (w >= 280) {
        setWebMeasuredWidth(Math.min(728, w));
      }
    };

    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(node);
    return () => ro.disconnect();
  }, [isWebTestPreview, eligible]);

  // Listen to native AdView load / failure / destruction callbacks
  useEffect(() => {
    if (!isNative) return;
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin) return;

    let active = true;
    const handlePromise = plugin.addListener('bannerStateChanged', (event) => {
      if (!active || event.bannerId !== bannerId) return;
      if (event.loaded && event.heightDp > 0) {
        setHasFailed(false);
        setLoadedHeightDp(event.heightDp);
      } else {
        setLoadedHeightDp(0);
        if (event.error) {
          setHasFailed(true);
        }
      }
    });

    return () => {
      active = false;
      handlePromise.then((h) => h.remove()).catch(() => {});
    };
  }, [bannerId, isNative]);

  // Mount / synchronize scroll position & clip bounds with native InlineAdaptiveBannerManager
  useEffect(() => {
    const plugin = getNativeAstroAdsPlugin();
    if (!plugin || !eligible || hasFailed) {
      if (plugin) {
        plugin.destroyInlineBanner({ bannerId }).catch(() => {});
      }
      return;
    }

    let rafId: number | null = null;
    let mounted = true;

    const getClipBounds = () => {
      const topBar = document.querySelector('header.topbar-header');
      const bottomNav = document.querySelector('.mobile-bottomnav-wrapper nav');
      const clipTopDp = topBar ? Math.max(0, Math.ceil(topBar.getBoundingClientRect().bottom)) : 0;
      const bottomRect = bottomNav?.getBoundingClientRect();
      const clipBottomDp =
        bottomRect && bottomRect.height > 0
          ? Math.max(clipTopDp, Math.floor(bottomRect.top))
          : window.innerHeight;
      return { clipTopDp, clipBottomDp };
    };

    const syncUpsert = () => {
      if (!mounted || !slotRef.current) return;
      const rect = slotRef.current.getBoundingClientRect();
      const widthDp = Math.max(280, Math.floor(rect.width || Math.min(window.innerWidth - 32, 680)));
      const { clipTopDp, clipBottomDp } = getClipBounds();
      const visible =
        rect.width > 0 &&
        rect.bottom > clipTopDp &&
        rect.top < clipBottomDp;

      plugin
        .upsertInlineBanner({
          bannerId,
          screen,
          widthDp,
          xDp: Math.round(rect.left),
          yDp: Math.round(rect.top),
          clipTopDp,
          clipBottomDp,
          visible,
        })
        .catch(() => {});
    };

    const syncPosition = () => {
      if (!mounted || !slotRef.current) return;
      const rect = slotRef.current.getBoundingClientRect();
      const { clipTopDp, clipBottomDp } = getClipBounds();
      const visible =
        rect.width > 0 &&
        rect.bottom > clipTopDp &&
        rect.top < clipBottomDp;

      plugin
        .updateInlineBannerPosition({
          bannerId,
          xDp: Math.round(rect.left),
          yDp: Math.round(rect.top),
          clipTopDp,
          clipBottomDp,
          visible,
        })
        .catch(() => {});
    };

    const schedulePositionSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncPosition();
      });
    };

    const initialTimer = window.setTimeout(syncUpsert, 60);

    // Use capture=true so nested scroll containers also sync banner coordinates
    window.addEventListener('scroll', schedulePositionSync, { passive: true, capture: true });
    window.addEventListener('resize', syncUpsert, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && slotRef.current) {
      resizeObserver = new ResizeObserver(() => {
        syncUpsert();
      });
      resizeObserver.observe(slotRef.current);
    }

    return () => {
      mounted = false;
      window.clearTimeout(initialTimer);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', schedulePositionSync, true);
      window.removeEventListener('resize', syncUpsert);
      resizeObserver?.disconnect();
      plugin.destroyInlineBanner({ bannerId }).catch(() => {});
    };
  }, [bannerId, eligible, hasFailed, screen]);

  // Never render any DOM footprint if not eligible or failed
  if (!eligible || hasFailed) {
    return null;
  }

  // In web/browser test preview mode, show an authentic responsive Inline Adaptive Test Ad card
  if (isWebTestPreview) {
    const adaptiveHeight = Math.max(90, Math.min(180, Math.round(webMeasuredWidth * 0.24)));
    return (
      <div
        ref={webPreviewContainerRef}
        className={className}
        aria-label="Advertisement"
        style={{
          width: '100%',
          maxWidth: '728px',
          margin: '16px auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 4px 5px',
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#64748B',
          }}
        >
          <span>Advertisement • {webMeasuredWidth}×{adaptiveHeight}dp</span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('astrorashi:open-pricing'))}
            style={{
              background: 'none',
              border: 'none',
              color: '#38BDF8',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Remove Ads
          </button>
        </div>
        <div
          style={{
            width: '100%',
            minHeight: `${adaptiveHeight}px`,
            borderRadius: '12px',
            border: '1px solid rgba(249, 115, 22, 0.28)',
            background: 'linear-gradient(135deg, rgba(16, 23, 34, 0.96) 0%, rgba(11, 14, 22, 0.98) 100%)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  color: '#050608',
                  backgroundColor: '#FBBF24',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  letterSpacing: '0.05em',
                }}
              >
                TEST AD
              </span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC' }}>
                AdMob Inline Adaptive Banner Preview
              </span>
            </div>
            <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>
              Ad Unit: <code style={{ color: '#FDBA74' }}>{AdMobConfig.getInlineAdaptiveBannerAdUnitId()}</code> • Free-tier scrollable placement ({screen})
            </span>
          </div>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#38BDF8',
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              padding: '6px 12px',
              borderRadius: '8px',
              whiteSpace: 'nowrap',
            }}
          >
            Hidden for Premium
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={className}
      aria-label={loadedHeightDp > 0 ? 'Advertisement' : undefined}
      style={{
        width: '100%',
        maxWidth: '728px',
        margin: loadedHeightDp > 0 ? '12px auto' : '0 auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transition: 'margin 180ms ease',
      }}
    >
      {loadedHeightDp > 0 && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 4px 4px',
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#64748B',
          }}
        >
          <span>Advertisement</span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('astrorashi:open-pricing'))}
            style={{
              background: 'none',
              border: 'none',
              color: '#38BDF8',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Remove Ads
          </button>
        </div>
      )}
      <div
        ref={slotRef}
        style={{
          width: '100%',
          height: loadedHeightDp > 0 ? `${loadedHeightDp}px` : '0px',
          overflow: 'hidden',
          borderRadius: loadedHeightDp > 0 ? '12px' : '0px',
          transition: 'height 180ms ease',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
