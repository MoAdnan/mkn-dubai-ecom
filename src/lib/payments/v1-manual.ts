import type {
  PaymentGateway,
  PaymentIntentParams,
  PaymentIntentResult,
} from "./types";

/**
 * V1 Manual Payment Handlers:
 * No automated online payment gateway or bank card processing.
 * Orders remain "pending" until payment is manually collected
 * (Cash on Delivery or verified UAE Bank Transfer / Store Settlement).
 */
export class CashOnDeliveryGateway implements PaymentGateway {
  name = "cod" as const;

  async createPaymentIntent(_params: PaymentIntentParams): Promise<PaymentIntentResult> {
    return {
      transactionId: `cod_manual_${Date.now()}`,
      gateway: "cod",
      status: "pending",
    };
  }

  async verifyWebhook() {
    return { orderId: "", status: "paid" as const };
  }

  async refundPayment() {
    return { success: true, refundId: `cod_manual_refund_${Date.now()}` };
  }
}

export class ManualTransferGateway implements PaymentGateway {
  name = "manual_transfer" as const;

  async createPaymentIntent(_params: PaymentIntentParams): Promise<PaymentIntentResult> {
    return {
      transactionId: `manual_transfer_${Date.now()}`,
      gateway: "manual_transfer",
      status: "pending",
    };
  }

  async verifyWebhook() {
    return { orderId: "", status: "paid" as const };
  }

  async refundPayment() {
    return { success: true, refundId: `manual_transfer_refund_${Date.now()}` };
  }
}

