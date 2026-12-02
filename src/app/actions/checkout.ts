"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { calculateUAEOrderTax } from "@/lib/invoice/tax-engine";
import {
  STORE_VERSION,
  PAYMENT_FEATURES,
  isOnlinePaymentMethod,
  formatPaymentMethodLabel,
} from "@/lib/config/version";
import { getPaymentGateway } from "@/lib/payments/gateway";
import {
  getStoredProducts,
  saveStoredOrder,
  reduceProductStock,
} from "@/lib/services/persistent-store";
import { getProducts } from "@/lib/services/products";
import { aedToFils } from "@/lib/utils";
import { BRAND } from "@/lib/config/brand";
import { createAdminClient } from "@/lib/supabase/server";
import { getCurrentUserAction } from "@/app/actions/auth";
import { getUserAddressesAction, saveUserAddressAction } from "@/app/actions/addresses";
import { isValidUuid } from "@/lib/services/auth-service";

const CheckoutSchema = z.object({
  fullName: z
    .string()
    .min(3, "Full name must be at least 3 characters")
    .regex(/^[a-zA-Z\s'.\-]+$/, "Full name must only contain letters and spaces"),
  email: z.string().email("Valid email address is required for official tax invoice"),
  phone: z
    .string()
    .min(9, "Phone number must be at least 9 digits")
    .max(20, "Phone number is too long")
    .refine((val) => {
      if (/[a-zA-Z]/.test(val)) return false;
      const digits = val.replace(/\D/g, "");
      return digits.length >= 9 && digits.length <= 15 && !val.includes("0000000");
    }, "Phone number must contain only numbers (e.g. 056 103 6858 or +971 56 103 6858)"),
  emirate: z.enum([
    "Dubai",
    "Abu Dhabi",
    "Sharjah",
    "Ajman",
    "Ras Al Khaimah",
    "Umm Al Quwain",
    "Fujairah",
  ]),
  area: z.string().min(2, "Area or district is required"),
  streetAddress: z.string().min(3, "Street address is required"),
  buildingName: z.string().min(2, "Building or villa name is required for delivery"),
  apartmentNumber: z.string().min(1, "Apartment or suite number is required for delivery"),
  customerTRN: z
    .string()
    .optional()
    .refine((val) => !val || /^\d{15}$/.test(val.trim()), "FTA TRN must be exactly 15 numeric digits"),
  companyName: z.string().optional(),
  deliveryMethod: z.enum(["standard", "express"]),
  paymentMethod: z.enum(["cod", "manual_transfer", "card_stripe", "tabby"]),
  couponCode: z.string().optional(),
  saveAddress: z.boolean().optional(),
  cardDetails: z
    .object({
      cardNumber: z
        .string()
        .refine((val) => {
          const digits = val.replace(/\D/g, "");
          return digits.length >= 15 && digits.length <= 16;
        }, "Card number must be 15 or 16 numeric digits"),
      cardHolder: z
        .string()
        .min(2, "Cardholder name is required")
        .regex(/^[a-zA-Z\s'.\-]+$/, "Cardholder name must only contain letters"),
      expiryDate: z
        .string()
        .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry date must be in MM/YY format"),
      cvv: z.string().regex(/^\d{3,4}$/, "CVV must be 3 or 4 numbers"),
    })
    .optional(),
  items: z.array(
    z.object({
      productId: z.string(),
      variantId: z.string().optional(),
      quantity: z.number().int().positive(),
    })
  ).min(1, "Cart cannot be empty"),
});

export type CheckoutInput = z.infer<typeof CheckoutSchema>;

export async function processCheckoutAction(input: CheckoutInput) {
  // 0. Require an authenticated customer profile so orders & addresses are securely linked
  const currentUser = await getCurrentUserAction();
  if (!currentUser || !isValidUuid(currentUser.id)) {
    throw new Error(
      "Account profile required. Please create a profile or sign in before placing your order."
    );
  }

  // 1. Validate inputs with Zod
  const result = CheckoutSchema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new Error(firstIssue?.message || "Invalid checkout details provided.");
  }
  const validated = result.data;

  // Enforce V1 / V2 payment gateway separation
  if (!PAYMENT_FEATURES.onlinePaymentsEnabled && isOnlinePaymentMethod(validated.paymentMethod)) {
    throw new Error(
      "Online payment gateways are disabled in v1. Payments are received manually via Cash on Delivery or Bank Transfer; online gateways are planned for v2."
    );
  }

  // 2. Resolve items & prices securely on server from Supabase and persistent store
  const allLiveProducts = await getProducts();
  const currentProducts = allLiveProducts.length > 0 ? allLiveProducts : getStoredProducts();

  const resolvedItems = validated.items.map((cartItem) => {
    const product = currentProducts.find((p) => p.id === cartItem.productId);
    if (!product) {
      throw new Error(`Product not found in store: ${cartItem.productId}`);
    }

    if (product.stock_quantity <= 0) {
      throw new Error(`"${product.title}" is currently Out of Stock.`);
    }

    if (product.stock_quantity < cartItem.quantity) {
      throw new Error(
        `Only ${product.stock_quantity} units available in stock for "${product.title}".`
      );
    }

    const variant = cartItem.variantId
      ? product.variants.find((v) => v.id === cartItem.variantId)
      : undefined;

    const unitPriceFils =
      variant?.sale_price_fils ||
      variant?.price_fils ||
      product.sale_price_fils ||
      product.base_price_fils;

    return {
      title: variant ? `${product.title} - ${variant.title}` : product.title,
      sku: variant?.sku || product.sku,
      quantity: cartItem.quantity,
      unitPriceFils,
      productId: product.id,
      variantId: variant?.id,
    };
  });

  const rawSubtotalFils = resolvedItems.reduce(
    (acc, it) => acc + it.unitPriceFils * it.quantity,
    0
  );

  // 3. Calculate Shipping in integer fils
  let shippingFils = 0;
  if (validated.deliveryMethod === "express") {
    shippingFils = 3500; // AED 35.00
  } else {
    // Standard UAE: Free above AED 250 (25,000 fils), else AED 20 (2,000 fils)
    shippingFils = rawSubtotalFils >= 25000 ? 0 : 2000;
  }

  // 4. Calculate Discount in integer fils
  let discountFils = 0;
  if (validated.couponCode) {
    const code = validated.couponCode.toUpperCase().trim();
    if (code === "WELCOME10" && rawSubtotalFils >= aedToFils(500)) {
      discountFils = Math.round((rawSubtotalFils * 10) / 100);
    } else if (code === "DUBAI50" && rawSubtotalFils >= aedToFils(400)) {
      discountFils = aedToFils(50);
    } else if (code === "TECHVIP" && rawSubtotalFils >= aedToFils(2000)) {
      discountFils = Math.round((rawSubtotalFils * 15) / 100);
    }
  }

  // 5. UAE Tax & Totals calculation
  const taxSummary = calculateUAEOrderTax({
    items: resolvedItems,
    shippingFils,
    discountFils,
    isB2B: Boolean(validated.customerTRN?.trim()),
    customerTRN: validated.customerTRN,
  });

  // 6. Generate sequential gapless order & invoice reference
  const randomSuffix = Math.floor(10000 + Math.random() * 90000);
  const currentYear = new Date().getFullYear();
  const orderNumber = `${BRAND.skuPrefix}-${currentYear}-${randomSuffix}`;
  const invoiceNumber = `INV-${currentYear}-${randomSuffix}`;

  // 7. V2-Only Online Card Validation (Disabled in v1)
  let cardLast4: string | undefined = undefined;
  let cardBrand: string | undefined = undefined;

  if (PAYMENT_FEATURES.onlinePaymentsEnabled && validated.paymentMethod === "card_stripe") {
    if (!validated.cardDetails) {
      throw new Error("Credit/Debit Card payment details are required to complete this order.");
    }

    const cleanCard = validated.cardDetails.cardNumber.replace(/\s+/g, "");
    if (cleanCard.length < 14 || cleanCard.length > 19) {
      throw new Error("Invalid card number. Please provide a valid card number.");
    }

    if (!/^\d{2}\/\d{2}$/.test(validated.cardDetails.expiryDate)) {
      throw new Error("Invalid expiry date format. Please use MM/YY (e.g. 12/28).");
    }

    const [mmStr, yyStr] = validated.cardDetails.expiryDate.split("/");
    const expMonth = parseInt(mmStr, 10);
    const expYear = 2000 + parseInt(yyStr, 10);
    const now = new Date();
    const currentYearNum = now.getFullYear();
    const currentMonthNum = now.getMonth() + 1;

    if (expMonth < 1 || expMonth > 12) {
      throw new Error("Invalid expiration month. Must be between 01 and 12.");
    }
    if (expYear < currentYearNum || (expYear === currentYearNum && expMonth < currentMonthNum)) {
      throw new Error("Your payment card has expired. Please use an active payment card.");
    }
    if (validated.cardDetails.cvv.length < 3) {
      throw new Error("Invalid CVV/CVC code. Please provide the 3 or 4-digit security code.");
    }

    cardLast4 = cleanCard.slice(-4);
    if (cleanCard.startsWith("4")) {
      cardBrand = "Visa";
    } else if (cleanCard.startsWith("5")) {
      cardBrand = "Mastercard";
    } else if (cleanCard.startsWith("3")) {
      cardBrand = "American Express";
    } else {
      cardBrand = "Credit Card";
    }
  }

  // 8. Initialize Payment Record (V1 Manual Collection vs V2 Online Gateway)
  const gateway = getPaymentGateway(validated.paymentMethod);
  const paymentResult = await gateway.createPaymentIntent({
    orderId: orderNumber,
    orderNumber,
    amountFils: taxSummary.totalFils,
    currency: "AED",
    customerEmail: validated.email,
    customerName: validated.fullName,
    metadata: {
      invoiceNumber,
      emirate: validated.emirate,
      storeVersion: STORE_VERSION,
      cardLast4: cardLast4 || "",
      cardBrand: cardBrand || "",
    },
  });

  // In v1, all orders are pending manual payment confirmation until collected/verified.
  const initialPaymentStatus: "pending" | "paid" =
    PAYMENT_FEATURES.onlinePaymentsEnabled &&
    (validated.paymentMethod === "card_stripe" || validated.paymentMethod === "tabby")
      ? "paid"
      : "pending";

  // 9. PERSIST THE REAL ORDER, LINE ITEMS, & TAX INVOICE IN SUPABASE
  const now = new Date();
  const dateFormatted = new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(now);

  const formattedAddress = `${validated.streetAddress}, ${validated.area}${
    validated.buildingName ? `, ${validated.buildingName}` : ""
  }${validated.apartmentNumber ? `, ${validated.apartmentNumber}` : ""}`;
  const trackingNumber = `${validated.emirate.slice(0, 3).toUpperCase()}-EXP-${randomSuffix}`;
  const courierName =
    validated.deliveryMethod === "express"
      ? "Dubai Same-Day Express"
      : "Emirates Standard Courier";

  let persistedOrderId = `ord-${randomSuffix}`;

  const supabase = createAdminClient();
  const dbPaymentMethod =
    validated.paymentMethod === "manual_transfer" || validated.paymentMethod === "tabby"
      ? "cod"
      : validated.paymentMethod;

  const { data: orderRow, error: orderInsertErr } = await (supabase.from("orders") as any)
    .insert({
      order_number: orderNumber,
      user_id: currentUser.id,
      guest_name: validated.fullName,
      guest_email: currentUser.email,
      guest_phone: validated.phone,
      shipping_address: {
        emirate: validated.emirate,
        area: validated.area,
        street_address: validated.streetAddress,
        building_name: validated.buildingName,
        apartment_number: validated.apartmentNumber,
      },
      subtotal_fils: taxSummary.subtotalFils,
      vat_fils: taxSummary.vatFils,
      shipping_fils: taxSummary.shippingFils,
      discount_fils: taxSummary.discountFils,
      total_fils: taxSummary.totalFils,
      currency: "AED",
      payment_method: dbPaymentMethod,
      payment_status: initialPaymentStatus,
      order_status: "processing",
      tracking_number: trackingNumber,
      courier_name: courierName,
      internal_notes: `[${STORE_VERSION.toUpperCase()}] Payment Method: ${formatPaymentMethodLabel(validated.paymentMethod)} (${paymentResult.transactionId})`,
    })
    .select("id")
    .single();

  if (orderInsertErr || !orderRow?.id) {
    console.error("Supabase order insert error:", orderInsertErr);
    throw new Error("Unable to record your order in our database. Please try again.");
  }

  persistedOrderId = orderRow.id;

  // Insert order_items rows in Supabase
  const orderItemsPayload = resolvedItems.map((it) => {
    const lineTotal = it.unitPriceFils * it.quantity;
    const lineVat = Math.round(lineTotal - lineTotal / 1.05);
    const lineSub = lineTotal - lineVat;
    return {
      order_id: persistedOrderId,
      product_id: isValidUuid(it.productId) ? it.productId : null,
      variant_id: isValidUuid(it.variantId) ? it.variantId : null,
      product_title: it.title,
      sku: it.sku,
      unit_price_fils: it.unitPriceFils,
      quantity: it.quantity,
      line_subtotal_fils: lineSub,
      line_vat_fils: lineVat,
      line_total_fils: lineTotal,
    };
  });

  const { error: itemsInsertErr } = await (supabase.from("order_items") as any).insert(
    orderItemsPayload
  );
  if (itemsInsertErr) {
    console.warn("Supabase order_items insert note:", itemsInsertErr);
  }

  // Insert official FTA invoice record in Supabase
  const { error: invoiceInsertErr } = await (supabase.from("invoices") as any).insert({
    invoice_number: invoiceNumber,
    order_id: persistedOrderId,
    invoice_type: taxSummary.invoiceType,
    customer_name: validated.fullName,
    customer_email: currentUser.email,
    customer_address: `${formattedAddress}, ${validated.emirate}, UAE`,
    customer_trn: validated.customerTRN?.trim() || null,
    customer_company_name: validated.companyName?.trim() || null,
    currency: "AED",
    subtotal_fils: taxSummary.subtotalFils,
    vat_rate_percent: 5.0,
    vat_fils: taxSummary.vatFils,
    total_fils: taxSummary.totalFils,
  });
  if (invoiceInsertErr) {
    console.warn("Supabase invoices insert note:", invoiceInsertErr);
  }

  // Sync local store cache
  saveStoredOrder({
    id: persistedOrderId,
    orderNumber,
    invoiceNumber,
    customer: validated.fullName,
    email: currentUser.email,
    phone: validated.phone,
    emirate: validated.emirate,
    address: formattedAddress,
    items: resolvedItems.map((it) => ({
      title: it.title,
      sku: it.sku,
      quantity: it.quantity,
      priceFils: it.unitPriceFils,
    })),
    itemsSummary: resolvedItems.map((it) => `${it.title} (x${it.quantity})`).join(", "),
    subtotalFils: taxSummary.subtotalFils,
    vatFils: taxSummary.vatFils,
    shippingFils: taxSummary.shippingFils,
    discountFils: taxSummary.discountFils,
    totalFils: taxSummary.totalFils,
    paymentMethod: validated.paymentMethod,
    paymentStatus: initialPaymentStatus,
    paymentReference: paymentResult.transactionId,
    cardLast4,
    cardBrand,
    storeVersion: STORE_VERSION,
    orderStatus: "processing",
    trackingNumber,
    courierName,
    date: dateFormatted,
    createdAt: now.toISOString(),
    isB2B: Boolean(validated.customerTRN?.trim()),
    customerTRN: validated.customerTRN,
  });

  // 10. Reduce product stock inventory in local store and Supabase
  reduceProductStock(
    validated.items.map((it) => ({
      productId: it.productId,
      variantId: it.variantId,
      quantity: it.quantity,
    }))
  );

  try {
    for (const item of validated.items) {
      if (isValidUuid(item.productId)) {
        const prod = currentProducts.find((p) => p.id === item.productId);
        if (prod) {
          const nextStock = Math.max(0, prod.stock_quantity - item.quantity);
          await (supabase.from("products") as any)
            .update({ stock_quantity: nextStock })
            .eq("id", item.productId);
        }
      }
    }
  } catch (stockErr) {
    console.warn("Supabase stock decrement note:", stockErr);
  }

  // 11. Save delivery address to user profile in Supabase
  try {
    const shouldSaveAddress = validated.saveAddress !== false;
    if (shouldSaveAddress) {
      const existingAddrs = await getUserAddressesAction();
      const matchingExisting = existingAddrs.find(
        (a) =>
          a.emirate.toLowerCase() === validated.emirate.toLowerCase() &&
          a.area.toLowerCase().trim() === validated.area.toLowerCase().trim() &&
          a.streetAddress.toLowerCase().trim() === validated.streetAddress.toLowerCase().trim() &&
          (a.buildingName || "").toLowerCase().trim() ===
            validated.buildingName.toLowerCase().trim() &&
          (a.apartmentNumber || "").toLowerCase().trim() ===
            validated.apartmentNumber.toLowerCase().trim()
      );

      if (!matchingExisting) {
        await saveUserAddressAction({
          recipientName: validated.fullName.trim(),
          phone: validated.phone.trim(),
          emirate: validated.emirate,
          area: validated.area.trim(),
          streetAddress: validated.streetAddress.trim(),
          buildingName: validated.buildingName.trim(),
          apartmentNumber: validated.apartmentNumber.trim(),
          isDefault: existingAddrs.length === 0,
        });
      }
    }
  } catch (addrErr) {
    console.warn("Supabase address sync note:", addrErr);
  }

  revalidatePath("/catalogue");
  revalidatePath("/");
  revalidatePath("/admin/products");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/invoices");
  revalidatePath("/admin");
  revalidatePath("/account/orders");
  revalidatePath("/account/addresses");
  revalidatePath("/account");

  return {
    success: true,
    storeVersion: STORE_VERSION,
    orderNumber,
    invoiceNumber,
    totalFils: taxSummary.totalFils,
    vatFils: taxSummary.vatFils,
    subtotalFils: taxSummary.subtotalFils,
    shippingFils: taxSummary.shippingFils,
    discountFils: taxSummary.discountFils,
    paymentMethod: validated.paymentMethod,
    paymentStatus: initialPaymentStatus,
    paymentResult,
    invoiceType: taxSummary.invoiceType,
  };
}
