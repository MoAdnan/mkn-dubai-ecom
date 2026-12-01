export type PaymentGatewayName =
  | "cod"
  | "manual_transfer"
  | "stripe"
  | "telr"
  | "paytabs"
  | "tabby";

export interface PaymentIntentParams {
  orderId: string;
  orderNumber: string;
  amountFils: number;
  currency: "AED";
  customerEmail: string;
  customerName: string;
  metadata?: Record<string, string>;
}

export interface PaymentIntentResult {
  clientSecret?: string;
  transactionId: string;
  gateway: PaymentGatewayName;
  status: "requires_payment_method" | "requires_confirmation" | "succeeded" | "pending";
  redirectUrl?: string;
}

export interface PaymentGateway {
  name: PaymentGatewayName;
  createPaymentIntent(params: PaymentIntentParams): Promise<PaymentIntentResult>;
  verifyWebhook(
    payload: string,
    signature: string
  ): Promise<{ orderId: string; status: "paid" | "failed" }>;
  refundPayment(
    transactionId: string,
    amountFils: number
  ): Promise<{ success: boolean; refundId: string }>;
}

