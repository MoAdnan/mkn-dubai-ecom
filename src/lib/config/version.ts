export type StoreVersion = "v1" | "v2";

/**
 * Release version separation:
 * - "v1" (Default): Manual payment collection ONLY (Cash on Delivery & Manual Bank/Store Transfer).
 *   Online payment gateways (Stripe, Tabby, Telr, PayTabs) are strictly disabled due to
 *   integrity risks and bank account setup.
 * - "v2" (Future): Enables online card processing (Stripe 3DS) and BNPL (Tabby).
 */
export const STORE_VERSION: StoreVersion =
  process.env.NEXT_PUBLIC_STORE_VERSION === "v2" ? "v2" : "v1";

export const IS_V1 = STORE_VERSION === "v1";
export const IS_V2 = STORE_VERSION === "v2";

export const PAYMENT_FEATURES = {
  version: STORE_VERSION,
  onlinePaymentsEnabled: IS_V2,
  stripeEnabled: IS_V2,
  tabbyEnabled: IS_V2,
  manualPaymentOnly: IS_V1,
} as const;

export type V1PaymentMethod = "cod" | "manual_transfer";
export type V2PaymentMethod = "card_stripe" | "tabby" | "cod";
export type PaymentMethod = V1PaymentMethod | V2PaymentMethod;

export function isOnlinePaymentMethod(method: string): boolean {
  return (
    method === "card_stripe" ||
    method === "card_telr" ||
    method === "card_paytabs" ||
    method === "tabby"
  );
}

export function formatPaymentMethodLabel(method?: string | null): string {
  switch (method) {
    case "cod":
      return "Cash on Delivery (COD)";
    case "manual_transfer":
      return "Manual Bank Transfer / Store Settlement";
    case "card_stripe":
      return "Card (Stripe)";
    case "tabby":
      return "Tabby (Pay in 4)";
    case "card_telr":
      return "Card (Telr)";
    case "card_paytabs":
      return "Card (PayTabs)";
    default:
      return "Manual Payment";
  }
}

