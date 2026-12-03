package com.astronex.app.ads;

import android.app.Activity;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Centralized entitlement-aware controller combining:
 * 1) Google Play Billing active subscriptions (SUBS) & permanent Remove Ads IAP (INAPP)
 * 2) Verified server/app subscription entitlement status (ACTIVE | INACTIVE | UNKNOWN)
 * 3) Google Play Billing v7 purchase flow launching, acknowledgement & localized catalog pricing
 *
 * Fail-closed rule:
 * - UNKNOWN -> ads are NOT shown until verification completes.
 * - ACTIVE  -> all ads are permanently disabled & torn down immediately (Premium SUBS or Remove Ads IAP).
 * - INACTIVE -> Free-user ads are permitted ONLY when Play Billing confirms neither SUBS nor Remove Ads IAP is owned.
 */
public class PremiumEntitlementChecker {

    private static final String TAG = "AstroPremiumChecker";

    public enum EntitlementState {
        UNKNOWN,
        ACTIVE,
        INACTIVE
    }

    public interface EntitlementListener {
        void onEntitlementChanged(EntitlementState newState, String source);
    }

    public interface CatalogCallback {
        void onCatalogReady(CatalogSnapshot snapshot);
    }

    public interface PurchaseCallback {
        void onPurchaseResult(
                boolean success,
                boolean cancelled,
                boolean restored,
                String productId,
                String purchaseToken,
                String productType,
                String message
        );
    }

    public static class CatalogSnapshot {
        public boolean billingAvailable;
        public String removeAdsPrice = "";
        public String premiumMonthlyPrice = "";
        public String premiumYearlyPrice = "";
        public String error = null;
    }

    private final Context appContext;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Map<String, ProductDetails> cachedProductDetails = new ConcurrentHashMap<>();

    private volatile EntitlementState playBillingState = EntitlementState.UNKNOWN;
    private volatile EntitlementState verifiedBackendState = EntitlementState.UNKNOWN;
    private volatile EntitlementState effectiveState = EntitlementState.UNKNOWN;

    private volatile boolean hasActiveSubscription = false;
    private volatile boolean hasAdFreeIap = false;
    private volatile String lastPlayPurchaseToken = "";
    private volatile String lastPlayProductId = "";
    private volatile String lastAdFreePurchaseToken = "";
    private volatile String lastAdFreeProductId = "";

    private BillingClient billingClient;
    private EntitlementListener listener;
    private volatile PurchaseCallback pendingPurchaseCallback;
    private volatile String pendingPurchaseProductId = "";
    private volatile String pendingPurchaseType = "";

    public PremiumEntitlementChecker(Context context) {
        this.appContext = context.getApplicationContext();
        initBillingClient();
    }

    public void setListener(EntitlementListener listener) {
        this.listener = listener;
    }

    private void initBillingClient() {
        PendingPurchasesParams pendingParams = PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .enablePrepaidPlans()
                .build();

        billingClient = BillingClient.newBuilder(appContext)
                .setListener(this::onPurchasesUpdated)
                .enablePendingPurchases(pendingParams)
                .build();
    }

    private void ensureConnected(Runnable onConnected, Runnable onUnavailable) {
        if (billingClient == null) {
            if (onUnavailable != null) onUnavailable.run();
            return;
        }
        if (billingClient.isReady()) {
            if (onConnected != null) onConnected.run();
            return;
        }

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    if (onConnected != null) onConnected.run();
                } else {
                    Log.w(TAG, "Billing setup unavailable (code " + billingResult.getResponseCode() + "): " + billingResult.getDebugMessage());
                    if (onUnavailable != null) onUnavailable.run();
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                Log.w(TAG, "Billing service disconnected");
            }
        });
    }

    private void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            acknowledgeUnacknowledgedPurchases(purchases);
            // Re-query both SUBS and INAPP so combined entitlement stays 100% accurate
            queryAllOwnedPurchases("play_purchases_updated", () -> {
                PurchaseCallback cb = pendingPurchaseCallback;
                if (cb != null) {
                    pendingPurchaseCallback = null;
                    Purchase matched = findPurchaseForProduct(purchases, pendingPurchaseProductId);
                    String token = matched != null ? matched.getPurchaseToken() : "";
                    String prodId = (matched != null && !matched.getProducts().isEmpty())
                            ? matched.getProducts().get(0)
                            : pendingPurchaseProductId;
                    boolean purchased = matched != null && matched.getPurchaseState() == Purchase.PurchaseState.PURCHASED;
                    boolean pending = matched != null && matched.getPurchaseState() == Purchase.PurchaseState.PENDING;

                    if (purchased) {
                        cb.onPurchaseResult(true, false, false, prodId, token, pendingPurchaseType, "Purchase completed and verified.");
                    } else if (pending) {
                        cb.onPurchaseResult(false, false, false, prodId, token, pendingPurchaseType, "Payment is pending in Google Play. Your entitlement will unlock automatically once confirmed.");
                    } else {
                        cb.onPurchaseResult(true, false, false, prodId, token, pendingPurchaseType, "Purchase processed.");
                    }
                }
            });
            return;
        }

        PurchaseCallback cb = pendingPurchaseCallback;
        pendingPurchaseCallback = null;

        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            if (cb != null) {
                cb.onPurchaseResult(false, true, false, pendingPurchaseProductId, "", pendingPurchaseType, "Purchase cancelled by user.");
            }
            return;
        }

        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            queryAllOwnedPurchases("play_item_already_owned", () -> {
                if (cb != null) {
                    String token = PlayBillingConfig.PRODUCT_REMOVE_ADS.equals(pendingPurchaseProductId)
                            ? lastAdFreePurchaseToken
                            : lastPlayPurchaseToken;
                    cb.onPurchaseResult(true, false, true, pendingPurchaseProductId, token, pendingPurchaseType, "Already owned — purchase restored automatically.");
                }
            });
            return;
        }

        if (cb != null) {
            cb.onPurchaseResult(
                    false,
                    false,
                    false,
                    pendingPurchaseProductId,
                    "",
                    pendingPurchaseType,
                    "Google Play Billing error (" + code + "): " + billingResult.getDebugMessage()
            );
        }
    }

    private Purchase findPurchaseForProduct(List<Purchase> purchases, String productId) {
        if (purchases == null) return null;
        for (Purchase p : purchases) {
            if (productId != null && !productId.isEmpty() && p.getProducts().contains(productId)) {
                return p;
            }
        }
        return purchases.isEmpty() ? null : purchases.get(0);
    }

    private void acknowledgeUnacknowledgedPurchases(List<Purchase> purchases) {
        if (purchases == null || billingClient == null || !billingClient.isReady()) return;
        for (Purchase p : purchases) {
            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && !p.isAcknowledged()) {
                AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
                        .setPurchaseToken(p.getPurchaseToken())
                        .build();
                billingClient.acknowledgePurchase(params, ackResult -> {
                    if (ackResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        Log.d(TAG, "Acknowledged Google Play purchase: " + p.getProducts());
                    } else {
                        Log.w(TAG, "Failed to acknowledge purchase: " + ackResult.getDebugMessage());
                    }
                });
            }
        }
    }

    /**
     * Queries Google Play Billing for BOTH active subscriptions (SUBS) and permanent Remove Ads (INAPP).
     */
    public void refreshPlayBillingEntitlement(Runnable onComplete) {
        ensureConnected(
                () -> queryAllOwnedPurchases("play_refresh", onComplete),
                () -> {
                    playBillingState = EntitlementState.INACTIVE;
                    hasActiveSubscription = false;
                    hasAdFreeIap = false;
                    recomputeEffectiveState("play_billing_unavailable");
                    if (onComplete != null) onComplete.run();
                }
        );
    }

    private void queryAllOwnedPurchases(String source, Runnable onComplete) {
        if (billingClient == null || !billingClient.isReady()) {
            if (onComplete != null) onComplete.run();
            return;
        }

        final List<Purchase> subsPurchases = Collections.synchronizedList(new ArrayList<>());
        final List<Purchase> inappPurchases = Collections.synchronizedList(new ArrayList<>());
        final AtomicInteger remaining = new AtomicInteger(2);
        final AtomicInteger okCount = new AtomicInteger(0);

        Runnable finishQuery = () -> {
            if (remaining.decrementAndGet() > 0) return;
            if (okCount.get() == 0) {
                if (verifiedBackendState == EntitlementState.UNKNOWN) {
                    playBillingState = EntitlementState.UNKNOWN;
                    recomputeEffectiveState("play_query_error");
                }
            } else {
                evaluateCombinedPlayPurchases(subsPurchases, inappPurchases, source);
            }
            if (onComplete != null) onComplete.run();
        };

        QueryPurchasesParams subsParams = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.SUBS)
                .build();
        billingClient.queryPurchasesAsync(subsParams, (result, purchases) -> {
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                okCount.incrementAndGet();
                if (purchases != null) {
                    subsPurchases.addAll(purchases);
                    acknowledgeUnacknowledgedPurchases(purchases);
                }
            }
            finishQuery.run();
        });

        QueryPurchasesParams inappParams = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.INAPP)
                .build();
        billingClient.queryPurchasesAsync(inappParams, (result, purchases) -> {
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                okCount.incrementAndGet();
                if (purchases != null) {
                    inappPurchases.addAll(purchases);
                    acknowledgeUnacknowledgedPurchases(purchases);
                }
            }
            finishQuery.run();
        });
    }

    private void evaluateCombinedPlayPurchases(
            List<Purchase> subsPurchases,
            List<Purchase> inappPurchases,
            String source
    ) {
        boolean activeSub = false;
        String subToken = "";
        String subProductId = "";

        if (subsPurchases != null) {
            for (Purchase p : subsPurchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    activeSub = true;
                    subToken = p.getPurchaseToken();
                    if (!p.getProducts().isEmpty()) {
                        subProductId = p.getProducts().get(0);
                    }
                    break;
                }
            }
        }

        boolean adFree = false;
        String adFreeToken = "";
        String adFreeProdId = "";

        if (inappPurchases != null) {
            for (Purchase p : inappPurchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                        && p.getProducts().contains(PlayBillingConfig.PRODUCT_REMOVE_ADS)) {
                    adFree = true;
                    adFreeToken = p.getPurchaseToken();
                    adFreeProdId = PlayBillingConfig.PRODUCT_REMOVE_ADS;
                    break;
                }
            }
        }

        this.hasActiveSubscription = activeSub;
        this.lastPlayPurchaseToken = subToken;
        this.lastPlayProductId = subProductId;
        this.hasAdFreeIap = adFree;
        this.lastAdFreePurchaseToken = adFreeToken;
        this.lastAdFreeProductId = adFreeProdId;

        this.playBillingState = (activeSub || adFree) ? EntitlementState.ACTIVE : EntitlementState.INACTIVE;
        recomputeEffectiveState(source);
    }

    /**
     * Fetches live product details & localized pricing from Google Play Console.
     */
    public void queryCatalog(CatalogCallback callback) {
        ensureConnected(
                () -> fetchCatalogInternal(callback),
                () -> {
                    CatalogSnapshot snap = new CatalogSnapshot();
                    snap.billingAvailable = false;
                    snap.error = "Google Play Billing unavailable on this device.";
                    if (callback != null) callback.onCatalogReady(snap);
                }
        );
    }

    private void fetchCatalogInternal(CatalogCallback callback) {
        CatalogSnapshot snapshot = new CatalogSnapshot();
        snapshot.billingAvailable = true;
        AtomicInteger remaining = new AtomicInteger(2);

        Runnable done = () -> {
            if (remaining.decrementAndGet() == 0 && callback != null) {
                callback.onCatalogReady(snapshot);
            }
        };

        // 1. Query One-Time In-App Products (Remove Ads)
        List<QueryProductDetailsParams.Product> inappList = new ArrayList<>();
        for (String id : PlayBillingConfig.INAPP_PRODUCT_IDS) {
            inappList.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(id)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build());
        }
        QueryProductDetailsParams inappParams = QueryProductDetailsParams.newBuilder()
                .setProductList(inappList)
                .build();

        billingClient.queryProductDetailsAsync(inappParams, (res, detailsList) -> {
            if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                for (ProductDetails pd : detailsList) {
                    cachedProductDetails.put(pd.getProductId(), pd);
                    if (PlayBillingConfig.PRODUCT_REMOVE_ADS.equals(pd.getProductId())
                            && pd.getOneTimePurchaseOfferDetails() != null) {
                        snapshot.removeAdsPrice = pd.getOneTimePurchaseOfferDetails().getFormattedPrice();
                    }
                }
            }
            done.run();
        });

        // 2. Query Subscriptions (Monthly & Yearly base plans or standalone sub IDs)
        List<QueryProductDetailsParams.Product> subsList = new ArrayList<>();
        for (String id : PlayBillingConfig.SUBS_PRODUCT_IDS) {
            subsList.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(id)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build());
        }
        QueryProductDetailsParams subsParams = QueryProductDetailsParams.newBuilder()
                .setProductList(subsList)
                .build();

        billingClient.queryProductDetailsAsync(subsParams, (res, detailsList) -> {
            if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                for (ProductDetails pd : detailsList) {
                    cachedProductDetails.put(pd.getProductId(), pd);
                    List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
                    if (offers == null) continue;

                    for (ProductDetails.SubscriptionOfferDetails offer : offers) {
                        if (offer.getPricingPhases().getPricingPhaseList().isEmpty()) continue;
                        String formattedPrice = offer.getPricingPhases().getPricingPhaseList().get(0).getFormattedPrice();
                        String basePlanId = offer.getBasePlanId();

                        if (PlayBillingConfig.BASE_PLAN_MONTHLY.equalsIgnoreCase(basePlanId)
                                || "monthly".equalsIgnoreCase(basePlanId)
                                || PlayBillingConfig.SUB_PREMIUM_MONTHLY_ALT.equals(pd.getProductId())) {
                            if (snapshot.premiumMonthlyPrice.isEmpty()) {
                                snapshot.premiumMonthlyPrice = formattedPrice;
                            }
                        } else if (PlayBillingConfig.BASE_PLAN_YEARLY.equalsIgnoreCase(basePlanId)
                                || "yearly".equalsIgnoreCase(basePlanId)
                                || PlayBillingConfig.SUB_PREMIUM_YEARLY_ALT.equals(pd.getProductId())) {
                            if (snapshot.premiumYearlyPrice.isEmpty()) {
                                snapshot.premiumYearlyPrice = formattedPrice;
                            }
                        }
                    }
                }
            }
            done.run();
        });
    }

    /**
     * Launches Google Play's native purchase sheet for either an INAPP product or a SUBS base plan.
     */
    public void launchPurchaseFlow(
            Activity activity,
            String productId,
            String productType,
            String basePlanId,
            PurchaseCallback callback
    ) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            if (callback != null) {
                callback.onPurchaseResult(false, false, false, productId, "", productType, "Activity unavailable for Google Play purchase.");
            }
            return;
        }

        if (pendingPurchaseCallback != null) {
            if (callback != null) {
                callback.onPurchaseResult(false, false, false, productId, "", productType, "Another Google Play purchase is already in progress.");
            }
            return;
        }

        String normalizedType = "inapp".equalsIgnoreCase(productType)
                ? BillingClient.ProductType.INAPP
                : BillingClient.ProductType.SUBS;

        ensureConnected(
                () -> queryAndLaunchProduct(activity, productId, normalizedType, basePlanId, callback),
                () -> {
                    if (callback != null) {
                        callback.onPurchaseResult(
                                false,
                                false,
                                false,
                                productId,
                                "",
                                normalizedType,
                                "Google Play Store billing is unavailable on this device. Install from Play Store internal/closed testing to complete purchases."
                        );
                    }
                }
        );
    }

    private void queryAndLaunchProduct(
            Activity activity,
            String productId,
            String billingType,
            String basePlanId,
            PurchaseCallback callback
    ) {
        List<QueryProductDetailsParams.Product> queryList = new ArrayList<>();
        queryList.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(billingType)
                .build());

        // Fallback lookup for alternate standalone monthly/yearly subscription IDs
        if (BillingClient.ProductType.SUBS.equals(billingType) && PlayBillingConfig.SUB_PREMIUM_ID.equals(productId)) {
            String altId = PlayBillingConfig.BASE_PLAN_YEARLY.equalsIgnoreCase(basePlanId)
                    ? PlayBillingConfig.SUB_PREMIUM_YEARLY_ALT
                    : PlayBillingConfig.SUB_PREMIUM_MONTHLY_ALT;
            queryList.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(altId)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build());
        }

        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(queryList)
                .build();

        billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsList) -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK
                    || productDetailsList == null
                    || productDetailsList.isEmpty()) {
                if (callback != null) {
                    callback.onPurchaseResult(
                            false,
                            false,
                            false,
                            productId,
                            "",
                            billingType,
                            "Product '" + productId + "' was not found in Google Play Console. Make sure the product is Active and your app version is uploaded to Play Console testing."
                    );
                }
                return;
            }

            ProductDetails chosen = productDetailsList.get(0);
            for (ProductDetails pd : productDetailsList) {
                if (productId.equals(pd.getProductId())) {
                    chosen = pd;
                    break;
                }
            }
            cachedProductDetails.put(chosen.getProductId(), chosen);

            BillingFlowParams.ProductDetailsParams.Builder pdBuilder =
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(chosen);

            if (BillingClient.ProductType.SUBS.equals(billingType)) {
                String offerToken = resolveOfferToken(chosen, basePlanId);
                if (offerToken == null || offerToken.isEmpty()) {
                    if (callback != null) {
                        callback.onPurchaseResult(
                                false,
                                false,
                                false,
                                chosen.getProductId(),
                                "",
                                billingType,
                                "No active subscription offer/base plan found for '" + chosen.getProductId() + "'."
                        );
                    }
                    return;
                }
                pdBuilder.setOfferToken(offerToken);
            }

            BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(pdBuilder.build()))
                    .build();

            pendingPurchaseCallback = callback;
            pendingPurchaseProductId = chosen.getProductId();
            pendingPurchaseType = billingType;

            final ProductDetails finalChosen = chosen;
            mainHandler.post(() -> {
                BillingResult launchResult = billingClient.launchBillingFlow(activity, flowParams);
                if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    PurchaseCallback cb = pendingPurchaseCallback;
                    pendingPurchaseCallback = null;
                    if (cb != null) {
                        cb.onPurchaseResult(
                                false,
                                launchResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED,
                                false,
                                finalChosen.getProductId(),
                                "",
                                billingType,
                                "Unable to open Google Play checkout: " + launchResult.getDebugMessage()
                        );
                    }
                }
            });
        });
    }

    private String resolveOfferToken(ProductDetails pd, String targetBasePlanId) {
        List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) return null;

        if (targetBasePlanId != null && !targetBasePlanId.isEmpty()) {
            for (ProductDetails.SubscriptionOfferDetails offer : offers) {
                if (targetBasePlanId.equalsIgnoreCase(offer.getBasePlanId())) {
                    return offer.getOfferToken();
                }
            }
            String shortName = targetBasePlanId.replace("-plan", "");
            for (ProductDetails.SubscriptionOfferDetails offer : offers) {
                if (shortName.equalsIgnoreCase(offer.getBasePlanId())) {
                    return offer.getOfferToken();
                }
            }
        }
        return offers.get(0).getOfferToken();
    }

    /**
     * Updates the backend-verified subscription / ad-free state (from /api/subscription/entitlement).
     */
    public void updateBackendVerifiedEntitlement(EntitlementState backendState, String source) {
        this.verifiedBackendState = backendState != null ? backendState : EntitlementState.UNKNOWN;
        recomputeEffectiveState(source != null ? source : "backend_verification");
    }

    private synchronized void recomputeEffectiveState(String source) {
        EntitlementState next;
        // If EITHER Google Play Billing (SUBS or Remove Ads INAPP) OR verified backend says ACTIVE -> strictly ACTIVE (Ad-Free)
        if (playBillingState == EntitlementState.ACTIVE || verifiedBackendState == EntitlementState.ACTIVE) {
            next = EntitlementState.ACTIVE;
        } else if (verifiedBackendState == EntitlementState.UNKNOWN) {
            // Fail closed while backend entitlement status is unverified/loading
            next = EntitlementState.UNKNOWN;
        } else if (playBillingState == EntitlementState.UNKNOWN) {
            // Wait until Play Billing check completes or gracefully falls back
            next = EntitlementState.UNKNOWN;
        } else {
            next = EntitlementState.INACTIVE;
        }

        boolean changed = next != this.effectiveState;
        this.effectiveState = next;
        if (changed && listener != null) {
            listener.onEntitlementChanged(next, source);
        }
    }

    public EntitlementState getEffectiveState() {
        return effectiveState;
    }

    public boolean isPremiumActive() {
        return effectiveState == EntitlementState.ACTIVE;
    }

    public boolean isConfirmedFree() {
        return effectiveState == EntitlementState.INACTIVE;
    }

    public boolean hasActiveSubscription() {
        return hasActiveSubscription;
    }

    public boolean hasAdFreeIap() {
        return hasAdFreeIap;
    }

    public String getLastPlayPurchaseToken() {
        return lastPlayPurchaseToken;
    }

    public String getLastPlayProductId() {
        return lastPlayProductId;
    }

    public String getLastAdFreePurchaseToken() {
        return lastAdFreePurchaseToken;
    }

    public String getLastAdFreeProductId() {
        return lastAdFreeProductId;
    }

    public void destroy() {
        pendingPurchaseCallback = null;
        if (billingClient != null) {
            try {
                billingClient.endConnection();
            } catch (Exception ignored) {
            }
            billingClient = null;
        }
    }
}
