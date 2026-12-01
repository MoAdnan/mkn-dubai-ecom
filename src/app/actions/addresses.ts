"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUserAction } from "@/app/actions/auth";
import { isValidUuid } from "@/lib/services/auth-service";
import { createAdminClient } from "@/lib/supabase/server";

export interface UserAddress {
  id: string;
  recipientName: string;
  phone: string;
  emirate: string;
  area: string;
  streetAddress: string;
  buildingName?: string;
  apartmentNumber?: string;
  landmark?: string;
  isDefault: boolean;
  createdAt?: string;
}

export async function getUserAddressesAction(): Promise<UserAddress[]> {
  const user = await getCurrentUserAction();
  if (!user || !isValidUuid(user.id)) return [];

  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase.from("addresses") as any)
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      return data.map((a: any) => ({
        id: a.id,
        recipientName: a.recipient_name,
        phone: a.phone,
        emirate: a.emirate,
        area: a.area,
        streetAddress: a.street_address,
        buildingName: a.building_name || undefined,
        apartmentNumber: a.apartment_number || undefined,
        landmark: a.landmark || undefined,
        isDefault: Boolean(a.is_default),
        createdAt: a.created_at,
      }));
    }
  } catch (err) {
    console.warn("Supabase addresses fetch note:", err);
  }

  return [];
}

export async function saveUserAddressAction(
  address: Omit<UserAddress, "id"> & { id?: string }
): Promise<{ success: boolean; address?: UserAddress; error?: string }> {
  const user = await getCurrentUserAction();
  if (!user || !isValidUuid(user.id)) {
    return { success: false, error: "Authentication required. Please sign in to save an address." };
  }

  if (!address.recipientName?.trim() || !address.phone?.trim()) {
    return { success: false, error: "Recipient name and phone number are required." };
  }
  if (!address.area?.trim() || !address.streetAddress?.trim()) {
    return { success: false, error: "Area and street address are required." };
  }

  const addrId = isValidUuid(address.id) ? address.id! : crypto.randomUUID();

  try {
    const supabase = createAdminClient();

    // Ensure profile exists for this authenticated user before inserting address FK
    await (supabase.from("profiles") as any).upsert({
      id: user.id,
      email: user.email,
      full_name: user.name,
      phone: user.phone || address.phone.trim(),
      role: user.role,
      updated_at: new Date().toISOString(),
    });

    if (address.isDefault) {
      await (supabase.from("addresses") as any)
        .update({ is_default: false })
        .eq("user_id", user.id);
    }

    const { data, error } = await (supabase.from("addresses") as any)
      .upsert({
        id: addrId,
        user_id: user.id,
        recipient_name: address.recipientName.trim(),
        phone: address.phone.trim(),
        emirate: address.emirate,
        area: address.area.trim(),
        street_address: address.streetAddress.trim(),
        building_name: address.buildingName?.trim() || null,
        apartment_number: address.apartmentNumber?.trim() || null,
        landmark: address.landmark?.trim() || null,
        is_default: Boolean(address.isDefault),
      })
      .select("*")
      .single();

    if (error) {
      console.error("Supabase address save error:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/account/addresses");
    revalidatePath("/account");
    revalidatePath("/checkout");

    return {
      success: true,
      address: data
        ? {
            id: data.id,
            recipientName: data.recipient_name,
            phone: data.phone,
            emirate: data.emirate,
            area: data.area,
            streetAddress: data.street_address,
            buildingName: data.building_name || undefined,
            apartmentNumber: data.apartment_number || undefined,
            landmark: data.landmark || undefined,
            isDefault: Boolean(data.is_default),
            createdAt: data.created_at,
          }
        : undefined,
    };
  } catch (err: any) {
    console.error("Supabase address save exception:", err);
    return { success: false, error: err?.message || "Failed to save address." };
  }
}

export async function deleteUserAddressAction(
  addressId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getCurrentUserAction();
  if (!user || !isValidUuid(user.id)) {
    return { success: false, error: "Authentication required." };
  }

  try {
    const supabase = createAdminClient();
    const { error } = await (supabase.from("addresses") as any)
      .delete()
      .eq("id", addressId)
      .eq("user_id", user.id);

    if (error) {
      return { success: false, error: error.message };
    }
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete address." };
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}
