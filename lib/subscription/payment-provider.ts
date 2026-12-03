import {
  BillingCycle,
  BillingInvoice,
  PaymentMethodType,
  PaymentStatus,
  PaymentTransaction,
  PlanTier,
  UserSubscription,
} from '@/types';
import { getPlanByTier } from './plans';

import { PLAY_BILLING_CONFIG } from './play-billing-config';

export interface CheckoutSessionRequest {
  userId: string;
  tier: PlanTier;
  billingCycle: BillingCycle;
  method: PaymentMethodType;
}

export interface CheckoutSessionResponse {
  transactionId: string;
  orderId: string;
  amount: number;
  currency: '₹';
  status: PaymentStatus;
  availableMethods: PaymentMethodType[];
}

export interface PaymentProvider {
  createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResponse>;
  verifyPayment(transactionId: string): Promise<{
    success: boolean;
    subscription: UserSubscription;
    invoice: BillingInvoice;
  }>;
  createRemoveAdsReceipt(params: {
    userId: string;
    method: PaymentMethodType;
    playPurchaseToken?: string;
    playProductId?: string;
  }): Promise<{
    success: boolean;
    invoice: BillingInvoice;
    productId: string;
    purchaseToken: string;
  }>;
}

class DirectPaymentProvider implements PaymentProvider {
  name = 'AstroRashi Billing & Play Store Provider';

  async createCheckoutSession(request: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    const plan = getPlanByTier(request.tier);
    const amount = request.billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

    const transactionId = 'txn_' + Date.now();
    const orderId = 'order_' + Math.random().toString(36).substring(2, 10);

    return {
      transactionId,
      orderId,
      amount,
      currency: '₹',
      status: 'pending',
      availableMethods: ['GooglePlay', 'UPI', 'Card', 'NetBanking', 'Wallet'],
    };
  }

  async verifyPayment(transactionId: string): Promise<{
    success: boolean;
    subscription: UserSubscription;
    invoice: BillingInvoice;
  }> {
    const now = new Date();
    const oneMonthLater = new Date(now.getTime() + 30 * 86400000);

    const subscription: UserSubscription = {
      id: 'sub_' + Math.random().toString(36).substring(2, 9),
      userId: 'usr_astronex_demo',
      tier: 'premium', // populated by caller
      billingCycle: 'monthly',
      status: 'active',
      startDate: now.toISOString().split('T')[0],
      renewalDate: oneMonthLater.toISOString().split('T')[0],
      autoRenew: true,
      currency: '₹',
      amount: PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.fallbackMonthlyPrice,
      paymentMethod: 'UPI / Web Preview',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const invoice: BillingInvoice = {
      id: 'inv_' + Date.now(),
      transactionId,
      date: now.toISOString().split('T')[0],
      planName: 'AstroRashi Premium',
      amount: PLAY_BILLING_CONFIG.PREMIUM_SUBSCRIPTION.fallbackMonthlyPrice,
      currency: '₹',
      status: 'Paid',
      invoiceNumber: 'INV-AR-' + Math.floor(100000 + Math.random() * 900000),
    };

    return {
      success: true,
      subscription,
      invoice,
    };
  }

  async createRemoveAdsReceipt(params: {
    userId: string;
    method: PaymentMethodType;
    playPurchaseToken?: string;
    playProductId?: string;
  }): Promise<{
    success: boolean;
    invoice: BillingInvoice;
    productId: string;
    purchaseToken: string;
  }> {
    const now = new Date();
    const productId = params.playProductId || PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.productId;
    const purchaseToken =
      params.playPurchaseToken || `iap_web_remove_ads_${Date.now()}`;

    const invoice: BillingInvoice = {
      id: 'inv_adfree_' + Date.now(),
      transactionId: purchaseToken,
      date: now.toISOString().split('T')[0],
      planName: `${PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.name} (One-Time IAP)`,
      amount: PLAY_BILLING_CONFIG.REMOVE_ADS_PRODUCT.fallbackPrice,
      currency: '₹',
      status: 'Paid',
      invoiceNumber: 'INV-IAP-' + Math.floor(100000 + Math.random() * 900000),
    };

    return {
      success: true,
      invoice,
      productId,
      purchaseToken,
    };
  }
}

export const paymentProvider = new DirectPaymentProvider();
