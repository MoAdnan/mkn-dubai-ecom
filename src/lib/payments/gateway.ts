import { PAYMENT_FEATURES, isOnlinePaymentMethod } from "@/lib/config/version";
import type { PaymentGateway } from "./types";
import { CashOnDeliveryGateway, ManualTransferGateway } from "./v1-manual";
import { StripeGateway, TabbyGateway } from "./v2-gateways";

export type {
  PaymentGatewayName,
  PaymentIntentParams,
  PaymentIntentResult,
  PaymentGateway,
} from "./types";
export { CashOnDeliveryGateway, ManualTransferGateway } from "./v1-manual";
export { StripeGateway, TabbyGateway } from "./v2-gateways";

/**
 * Payment Gateway Resolver with V1 / V2 Release Guard:
 * - In v1: Online gateways are blocked; only manual collection methods (cod, manual_transfer) are permitted.
 * - In v2: Enables Stripe & Tabby alongside manual collection methods.
 */
export function getPaymentGateway(
  method: "cod" | "manual_transfer" | "card_stripe" | "card_telr" | "card_paytabs" | "tabby"
): PaymentGateway {
  if (!PAYMENT_FEATURES.onlinePaymentsEnabled && isOnlinePaymentMethod(method)) {
    throw new Error(
      "Online payment integration is disabled in v1. Payments are collected manually via Cash on Delivery or Bank/Store Transfer; online gateways are planned for v2."
    );
  }

  switch (method) {
    case "card_stripe":
      return new StripeGateway();
    case "tabby":
      return new TabbyGateway();
    case "manual_transfer":
      return new ManualTransferGateway();
    case "cod":
    default:
      return new CashOnDeliveryGateway();
  }
}
