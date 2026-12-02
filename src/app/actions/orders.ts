"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserAction } from "@/app/actions/auth";
import { isValidUuid } from "@/lib/services/auth-service";
import { createAdminClient } from "@/lib/supabase/server";
import {
  updateStoredOrderStatus,
  updateStoredOrderPaymentStatus,
  type StoredOrder,
  type StoredInvoice,
} from "@/lib/services/persistent-store";

function formatOrderDate(isoDate?: string | null): string {
  try {
    const dt = isoDate ? new Date(isoDate) : new Date();
    return new Intl.DateTimeFormat("en-AE", {
      timeZone: "Asia/Dubai",
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(dt);
  } catch {
    return "Recent";
  }
}

function resolvePaymentMethodFromRow(row: any): StoredOrder["paymentMethod"] {
  const notes = String(row.internal_notes || "");
  if (notes.includes("Manual Bank Transfer")) return "manual_transfer";
  if (notes.includes("Tabby")) return "tabby";
  if (row.payment_method === "card_stripe") return "card_stripe";
  return "cod";
}

function mapSupabaseOrderRow(row: any): StoredOrder {
  const shipping = (row.shipping_address || {}) as {
    emirate?: string;
    area?: string;
    street_address?: string;
    building_name?: string;
    apartment_number?: string;
  };

  const formattedAddress = [
    shipping.street_address,
    shipping.area,
    shipping.building_name,
    shipping.apartment_number,
  ]
    .filter(Boolean)
    .join(", ");

  const rawItems: any[] = Array.isArray(row.order_items) ? row.order_items : [];
  const items = rawItems.map((it) => ({
    title: it.product_title || "Product",
    sku: it.sku || undefined,
    quantity: Number(it.quantity) || 1,
    priceFils: Number(it.unit_price_fils) || 0,
  }));

  const rawInvoices: any[] = Array.isArray(row.invoices) ? row.invoices : [];
  const primaryInvoice = rawInvoices[0];
  const invoiceNumber =
    primaryInvoice?.invoice_number ||
    `INV-${String(row.order_number || "").replace("MKN-", "")}`;

  const itemsSummary =
    items.length > 0
      ? items.map((it) => `${it.title} (x${it.quantity})`).join(", ")
      : "Order items";

  return {
    id: row.id,
    orderNumber: row.order_number,
    invoiceNumber,
    customer: row.guest_name || "Customer",
    email: row.guest_email || "",
    phone: row.guest_phone || "",
    emirate: shipping.emirate || "Dubai",
    address: formattedAddress || "Dubai, UAE",
    items,
    itemsSummary,
    subtotalFils: Number(row.subtotal_fils) || 0,
    vatFils: Number(row.vat_fils) || 0,
    shippingFils: Number(row.shipping_fils) || 0,
    discountFils: Number(row.discount_fils) || 0,
    totalFils: Number(row.total_fils) || 0,
    paymentMethod: resolvePaymentMethodFromRow(row),
    paymentStatus: (row.payment_status as StoredOrder["paymentStatus"]) || "pending",
    orderStatus: (row.order_status as StoredOrder["orderStatus"]) || "processing",
    trackingNumber: row.tracking_number || "",
    courierName: row.courier_name || "Emirates Standard Courier",
    date: formatOrderDate(row.created_at),
    createdAt: row.created_at || new Date().toISOString(),
    isB2B: primaryInvoice?.invoice_type === "full" || Boolean(primaryInvoice?.customer_trn),
    customerTRN: primaryInvoice?.customer_trn || undefined,
  };
}

export async function getAdminOrdersAction(): Promise<StoredOrder[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return [];
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase.from("orders") as any)
      .select("*, order_items(*), invoices(*)")
      .not("user_id", "is", null)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase getAdminOrders error:", error);
      return [];
    }

    return (data || []).map(mapSupabaseOrderRow);
  } catch (err) {
    console.error("getAdminOrders exception:", err);
    return [];
  }
}

export async function getOrderByNumberAction(
  orderNumber: string
): Promise<StoredOrder | null> {
  const user = await getCurrentUserAction();
  if (!user || !isValidUuid(user.id)) {
    return null;
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase.from("orders") as any)
      .select("*, order_items(*), invoices(*)")
      .eq("order_number", orderNumber)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    // Strict ownership enforcement: customers only see their own orders
    if (
      user.role === "customer" &&
      data.user_id !== user.id &&
      data.guest_email?.toLowerCase() !== user.email.toLowerCase()
    ) {
      return null;
    }

    return mapSupabaseOrderRow(data);
  } catch {
    return null;
  }
}

export async function updateOrderStatusAction(
  orderId: string,
  status: StoredOrder["orderStatus"],
  trackingNumber?: string
): Promise<StoredOrder[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    throw new Error("Unauthorized: Admin or Staff permission required.");
  }

  try {
    const supabase = createAdminClient();
    const updates: Record<string, any> = {
      order_status: status,
      updated_at: new Date().toISOString(),
    };
    if (trackingNumber !== undefined) {
      updates.tracking_number = trackingNumber;
    }
    if (status === "delivered") {
      updates.payment_status = "paid";
    }

    const matchCol = isValidUuid(orderId) ? "id" : "order_number";
    const { error } = await (supabase.from("orders") as any)
      .update(updates)
      .eq(matchCol, orderId);

    if (error) {
      console.error("Supabase updateOrderStatus error:", error);
    }
  } catch (err) {
    console.warn("Supabase updateOrderStatus note:", err);
  }

  updateStoredOrderStatus(orderId, status, trackingNumber);

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/account/orders");
  revalidatePath("/account");

  return getAdminOrdersAction();
}

/**
 * Manual Payment Verification:
 * Allows admin/staff to record manual payment receipt (Cash on Delivery or Bank/Store Transfer)
 * or mark refunded directly in Supabase orders table.
 */
export async function updateOrderPaymentStatusAction(
  orderId: string,
  paymentStatus: StoredOrder["paymentStatus"],
  paymentReference?: string
): Promise<StoredOrder[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    throw new Error("Unauthorized: Admin or Staff permission required.");
  }

  try {
    const supabase = createAdminClient();
    const matchCol = isValidUuid(orderId) ? "id" : "order_number";
    const { error } = await (supabase.from("orders") as any)
      .update({
        payment_status: paymentStatus,
        updated_at: new Date().toISOString(),
        ...(paymentReference ? { internal_notes: `Manual Payment Ref: ${paymentReference}` } : {}),
      })
      .eq(matchCol, orderId);

    if (error) {
      console.error("Supabase updateOrderPaymentStatus error:", error);
    }
  } catch (err) {
    console.warn("Supabase payment status sync note:", err);
  }

  updateStoredOrderPaymentStatus(orderId, paymentStatus, paymentReference);

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/account/orders");
  revalidatePath("/account");

  return getAdminOrdersAction();
}

export async function getAdminInvoicesAction(): Promise<StoredInvoice[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return [];
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase.from("orders") as any)
      .select("*, invoices(*)")
      .not("user_id", "is", null)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return data.map((row: any): StoredInvoice => {
      const inv = Array.isArray(row.invoices) ? row.invoices[0] : null;
      const shipping = row.shipping_address || {};
      const addr = [
        shipping.street_address,
        shipping.area,
        shipping.building_name,
        shipping.apartment_number,
      ]
        .filter(Boolean)
        .join(", ");

      return {
        id: inv?.id || row.id,
        invoiceNumber:
          inv?.invoice_number ||
          `INV-${String(row.order_number || "").replace("MKN-", "")}`,
        orderNumber: row.order_number,
        invoiceType: inv?.invoice_type || "simplified",
        issueDate: formatOrderDate(inv?.issue_date || row.created_at),
        customer: inv?.customer_name || row.guest_name || "Customer",
        email: inv?.customer_email || row.guest_email || "",
        phone: row.guest_phone || "",
        address: addr || "Dubai, UAE",
        emirate: shipping.emirate || "Dubai",
        customerTRN: inv?.customer_trn || undefined,
        subtotalFils: Number(inv?.subtotal_fils ?? row.subtotal_fils) || 0,
        vatFils: Number(inv?.vat_fils ?? row.vat_fils) || 0,
        totalFils: Number(inv?.total_fils ?? row.total_fils) || 0,
        createdAt: inv?.created_at || row.created_at,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Strictly User-Based Orders from Supabase:
 * Returns only orders tied to the currently authenticated customer's Supabase user_id.
 */
export async function getCustomerOrdersAction(): Promise<StoredOrder[]> {
  const user = await getCurrentUserAction();
  if (!user || !isValidUuid(user.id)) {
    return [];
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase.from("orders") as any)
      .select("*, order_items(*), invoices(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase getCustomerOrders error:", error);
      return [];
    }

    return (data || []).map(mapSupabaseOrderRow);
  } catch (err) {
    console.error("getCustomerOrders exception:", err);
    return [];
  }
}

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  emirate: string;
  ordersCount: number;
  totalSpentFils: number;
  isB2B: boolean;
  trn: string | null;
  isBlocked: boolean;
  lastOrderDate?: string;
}

export async function getAdminCustomersAction(): Promise<CustomerSummary[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return [];
  }

  try {
    const supabase = createAdminClient();
    const [{ data: profiles }, { data: orders }] = await Promise.all([
      (supabase.from("profiles") as any)
        .select("*")
        .order("created_at", { ascending: false }),
      (supabase.from("orders") as any)
        .select("id, user_id, guest_email, total_fils, shipping_address, created_at")
        .not("user_id", "is", null),
    ]);

    const customerMap = new Map<string, CustomerSummary>();

    for (const p of profiles || []) {
      customerMap.set(p.id, {
        id: p.id,
        name: p.full_name || p.email?.split("@")[0] || "Customer",
        email: p.email || "",
        phone: p.phone || "",
        emirate: "Dubai",
        ordersCount: 0,
        totalSpentFils: 0,
        isB2B: Boolean(p.trn),
        trn: p.trn || null,
        isBlocked: Boolean(p.is_blocked),
      });
    }

    for (const ord of orders || []) {
      const existing = ord.user_id ? customerMap.get(ord.user_id) : undefined;
      if (existing) {
        existing.ordersCount += 1;
        existing.totalSpentFils += Number(ord.total_fils) || 0;
        if (ord.shipping_address?.emirate) {
          existing.emirate = ord.shipping_address.emirate;
        }
        const formatted = formatOrderDate(ord.created_at);
        if (!existing.lastOrderDate) {
          existing.lastOrderDate = formatted;
        }
      }
    }

    return Array.from(customerMap.values());
  } catch (err) {
    console.error("getAdminCustomers exception:", err);
    return [];
  }
}
