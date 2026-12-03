package com.astronex.app.ads;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;

import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Manages genuine Google AdMob Inline Adaptive Banner Ads inside a clipped Android overlay
 * synchronized with scrollable WebView slots.
 *
 * Guarantees:
 * - Uses AdSize.getCurrentOrientationInlineAdaptiveBannerAdSize(context, widthDp)
 * - Dynamically measures loaded banner height & notifies WebView so content flows cleanly
 * - Clips strictly between TopBar and BottomNav insets (no overlapping UI controls)
 * - Collapses cleanly (0dp) on load failure or offline state (no blank boxes)
 * - Immediately removes and destroys all AdViews when Premium becomes active or excluded screens open
 */
public class InlineAdaptiveBannerManager {

    private static final String TAG = "AstroInlineBannerMgr";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Map<String, BannerSlot> slots = new HashMap<>();

    private FrameLayout overlayContainer = null;
    private int currentClipTopPx = 0;
    private int currentClipBottomPx = 0;
    private boolean overlaysSuppressed = false;

    public interface BannerEventListener {
        void onBannerLoaded(String bannerId, int widthDp, int heightDp);
        void onBannerFailed(String bannerId, String error);
        void onBannerDestroyed(String bannerId);
    }

    public interface EligibilitySupplier {
        boolean canLoadBannerOnScreen(String screenName);
    }

    private BannerEventListener listener;
    private EligibilitySupplier eligibilitySupplier;

    private static class BannerSlot {
        final String bannerId;
        final String screenName;
        AdView adView;
        int requestedWidthDp;
        int loadedHeightDp = 0;
        boolean isLoaded = false;
        boolean visibleInViewport = true;
        int xPx = 0;
        int yPx = 0;
        int widthPx = 0;

        BannerSlot(String bannerId, String screenName, int requestedWidthDp) {
            this.bannerId = bannerId;
            this.screenName = screenName;
            this.requestedWidthDp = requestedWidthDp;
        }
    }

    public void setListener(BannerEventListener listener) {
        this.listener = listener;
    }

    public void setEligibilitySupplier(EligibilitySupplier supplier) {
        this.eligibilitySupplier = supplier;
    }

    private void ensureOverlayContainer(Activity activity) {
        if (overlayContainer != null && overlayContainer.getParent() != null) {
            return;
        }
        ViewGroup contentRoot = activity.findViewById(android.R.id.content);
        if (contentRoot == null) return;

        overlayContainer = new FrameLayout(activity);
        overlayContainer.setClipChildren(true);
        overlayContainer.setClipToPadding(true);
        overlayContainer.setClickable(false);
        overlayContainer.setFocusable(false);

        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        );
        contentRoot.addView(overlayContainer, params);
    }

    public void upsertBanner(
            Activity activity,
            String bannerId,
            String screenName,
            int widthDp,
            int xDp,
            int yDp,
            int clipTopDp,
            int clipBottomDp,
            boolean visible
    ) {
        mainHandler.post(() -> {
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
                return;
            }
            if (eligibilitySupplier == null || !eligibilitySupplier.canLoadBannerOnScreen(screenName)) {
                destroyBannerInternal(bannerId);
                return;
            }

            ensureOverlayContainer(activity);
            if (overlayContainer == null) return;

            float density = activity.getResources().getDisplayMetrics().density;
            int safeWidthDp = Math.max(280, Math.min(widthDp, 728));
            int widthPx = Math.round(safeWidthDp * density);
            int xPx = Math.round(xDp * density);
            int yPx = Math.round(yDp * density);

            updateClipBounds(activity, clipTopDp, clipBottomDp, density);

            BannerSlot existing = slots.get(bannerId);
            boolean needsNewAdView = existing == null
                    || existing.adView == null
                    || Math.abs(existing.requestedWidthDp - safeWidthDp) > 24;

            if (needsNewAdView) {
                destroyBannerInternal(bannerId);
                BannerSlot slot = new BannerSlot(bannerId, screenName, safeWidthDp);
                slot.xPx = xPx;
                slot.yPx = yPx;
                slot.widthPx = widthPx;
                slot.visibleInViewport = visible;

                AdView adView = new AdView(activity);
                adView.setAdUnitId(AdMobConfig.getInlineAdaptiveBannerAdUnitId());
                AdSize inlineSize = AdSize.getCurrentOrientationInlineAdaptiveBannerAdSize(activity, safeWidthDp);
                adView.setAdSize(inlineSize);
                adView.setVisibility(View.GONE);

                slot.adView = adView;
                slots.put(bannerId, slot);

                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        widthPx,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        Gravity.TOP | Gravity.START
                );
                lp.leftMargin = xPx;
                lp.topMargin = Math.max(-2000, yPx - currentClipTopPx);
                overlayContainer.addView(adView, lp);

                adView.setAdListener(new AdListener() {
                    @Override
                    public void onAdLoaded() {
                        if (eligibilitySupplier == null || !eligibilitySupplier.canLoadBannerOnScreen(screenName)) {
                            destroyBannerInternal(bannerId);
                            return;
                        }
                        slot.isLoaded = true;
                        int measuredWidthSpec = View.MeasureSpec.makeMeasureSpec(slot.widthPx, View.MeasureSpec.EXACTLY);
                        int measuredHeightSpec = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED);
                        adView.measure(measuredWidthSpec, measuredHeightSpec);

                        int measuredHeightPx = adView.getMeasuredHeight();
                        if (measuredHeightPx <= 0 && adView.getAdSize() != null) {
                            measuredHeightPx = adView.getAdSize().getHeightInPixels(activity);
                        }
                        int heightDp = Math.max(50, Math.round(measuredHeightPx / density));
                        slot.loadedHeightDp = heightDp;
                        applySlotVisibilityAndPosition(slot);

                        if (listener != null) {
                            listener.onBannerLoaded(bannerId, safeWidthDp, heightDp);
                        }
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                        Log.w(TAG, "Inline Adaptive Banner failed (" + bannerId + "): " + loadAdError.getMessage());
                        slot.isLoaded = false;
                        slot.loadedHeightDp = 0;
                        destroyBannerInternal(bannerId);
                        if (listener != null) {
                            listener.onBannerFailed(bannerId, loadAdError.getMessage());
                        }
                    }
                });

                AdRequest request = new AdRequest.Builder().build();
                adView.loadAd(request);
            } else {
                existing.xPx = xPx;
                existing.yPx = yPx;
                existing.widthPx = widthPx;
                existing.visibleInViewport = visible;
                applySlotVisibilityAndPosition(existing);
            }
        });
    }

    public void updatePosition(
            Activity activity,
            String bannerId,
            int xDp,
            int yDp,
            int clipTopDp,
            int clipBottomDp,
            boolean visible
    ) {
        mainHandler.post(() -> {
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
            BannerSlot slot = slots.get(bannerId);
            if (slot == null || slot.adView == null) return;

            float density = activity.getResources().getDisplayMetrics().density;
            updateClipBounds(activity, clipTopDp, clipBottomDp, density);

            slot.xPx = Math.round(xDp * density);
            slot.yPx = Math.round(yDp * density);
            slot.visibleInViewport = visible;
            applySlotVisibilityAndPosition(slot);
        });
    }

    public void setOverlaysSuppressed(boolean suppressed) {
        mainHandler.post(() -> {
            this.overlaysSuppressed = suppressed;
            if (overlayContainer != null) {
                overlayContainer.setVisibility(suppressed ? View.GONE : View.VISIBLE);
            }
            for (BannerSlot slot : slots.values()) {
                applySlotVisibilityAndPosition(slot);
            }
        });
    }

    public void destroyBanner(String bannerId) {
        mainHandler.post(() -> destroyBannerInternal(bannerId));
    }

    public void destroyAll() {
        mainHandler.post(() -> {
            Iterator<Map.Entry<String, BannerSlot>> it = slots.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<String, BannerSlot> entry = it.next();
                BannerSlot slot = entry.getValue();
                removeAdView(slot);
                it.remove();
                if (listener != null) {
                    listener.onBannerDestroyed(entry.getKey());
                }
            }
        });
    }

    public void onPause() {
        mainHandler.post(() -> {
            for (BannerSlot slot : slots.values()) {
                if (slot.adView != null) {
                    slot.adView.pause();
                }
            }
        });
    }

    public void onResume() {
        mainHandler.post(() -> {
            for (BannerSlot slot : slots.values()) {
                if (slot.adView != null) {
                    slot.adView.resume();
                }
            }
        });
    }

    private void updateClipBounds(Activity activity, int clipTopDp, int clipBottomDp, float density) {
        if (overlayContainer == null) return;
        ViewGroup contentRoot = activity.findViewById(android.R.id.content);
        int rootHeight = contentRoot != null ? contentRoot.getHeight() : activity.getResources().getDisplayMetrics().heightPixels;
        if (rootHeight <= 0) {
            rootHeight = activity.getResources().getDisplayMetrics().heightPixels;
        }

        int nextTop = Math.max(0, Math.round(clipTopDp * density));
        int nextBottom = clipBottomDp > 0 ? Math.min(rootHeight, Math.round(clipBottomDp * density)) : rootHeight;
        if (nextBottom < nextTop) {
            nextBottom = nextTop;
        }

        if (nextTop != currentClipTopPx || nextBottom != currentClipBottomPx) {
            currentClipTopPx = nextTop;
            currentClipBottomPx = nextBottom;

            FrameLayout.LayoutParams containerParams = (FrameLayout.LayoutParams) overlayContainer.getLayoutParams();
            if (containerParams != null) {
                containerParams.topMargin = currentClipTopPx;
                containerParams.bottomMargin = Math.max(0, rootHeight - currentClipBottomPx);
                overlayContainer.setLayoutParams(containerParams);
            }
        }
    }

    private void applySlotVisibilityAndPosition(BannerSlot slot) {
        if (slot.adView == null) return;
        boolean shouldShow = slot.isLoaded && slot.visibleInViewport && !overlaysSuppressed && (currentClipBottomPx > currentClipTopPx);

        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) slot.adView.getLayoutParams();
        if (lp != null) {
            lp.width = slot.widthPx;
            lp.leftMargin = slot.xPx;
            lp.topMargin = slot.yPx - currentClipTopPx;
            slot.adView.setLayoutParams(lp);
        }
        slot.adView.setVisibility(shouldShow ? View.VISIBLE : View.GONE);
    }

    private void destroyBannerInternal(String bannerId) {
        BannerSlot removed = slots.remove(bannerId);
        if (removed != null) {
            removeAdView(removed);
            if (listener != null) {
                listener.onBannerDestroyed(bannerId);
            }
        }
    }

    private void removeAdView(BannerSlot slot) {
        if (slot.adView != null) {
            try {
                if (overlayContainer != null) {
                    overlayContainer.removeView(slot.adView);
                }
                slot.adView.destroy();
            } catch (Exception e) {
                Log.w(TAG, "Error destroying AdView: " + e.getMessage());
            }
            slot.adView = null;
        }
    }
}
