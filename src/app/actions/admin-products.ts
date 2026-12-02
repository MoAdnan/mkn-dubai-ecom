"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserAction } from "@/app/actions/auth";
import { isValidUuid } from "@/lib/services/auth-service";
import {
  DEFAULT_PRODUCT_IMAGE,
  mapSupabaseProductRow,
} from "@/lib/services/products";
import { createAdminClient } from "@/lib/supabase/server";
import type { DemoProduct } from "@/lib/products-data";

const CATEGORY_SLUG_MAP: Record<string, string> = {
  smartphones: "smartphones",
  "laptops & computing": "laptops",
  "audio & hi-fi": "audio",
  wearables: "wearables",
  "gaming & consoles": "gaming",
  "smart living & tvs": "smart-home",
};

function slugify(value: string, fallbackPrefix = "item"): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

async function requireAdminOrStaff() {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    throw new Error("Unauthorized: Admin or staff access is required.");
  }
  return user;
}

async function fetchAdminProductsFromSupabase(): Promise<DemoProduct[]> {
  const supabase = createAdminClient();
  const { data, error } = await (supabase.from("products") as any)
    .select(`
      *,
      categories (id, name, slug),
      brands (id, name, slug),
      product_images (image_url, alt_text, is_primary, display_order),
      product_variants (id, title, sku, price_fils, sale_price_fils, stock_quantity, color, storage)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load products from Supabase: ${error.message}`);
  }

  return (data || []).map(mapSupabaseProductRow);
}

async function ensureTaxonomyId(
  supabase: any,
  table: "categories" | "brands",
  rawName: string,
  slugOverrides?: Record<string, string>
): Promise<string | null> {
  const cleanName = rawName.trim();
  if (!cleanName) return null;

  const targetSlug =
    slugOverrides?.[cleanName.toLowerCase()] || slugify(cleanName, table);

  const { data: bySlug } = await supabase
    .from(table)
    .select("id")
    .eq("slug", targetSlug)
    .maybeSingle();

  if (bySlug?.id) return bySlug.id;

  const { data: byName } = await supabase
    .from(table)
    .select("id")
    .ilike("name", cleanName)
    .maybeSingle();

  if (byName?.id) return byName.id;

  const { data: inserted, error: insertErr } = await supabase
    .from(table)
    .insert({ name: cleanName, slug: targetSlug })
    .select("id")
    .single();

  if (insertErr) {
    // Handle race condition if another request inserted the same slug
    const { data: retry } = await supabase
      .from(table)
      .select("id")
      .eq("slug", targetSlug)
      .maybeSingle();
    if (retry?.id) return retry.id;
    throw new Error(`Failed to resolve ${table} entry "${cleanName}": ${insertErr.message}`);
  }

  return inserted?.id || null;
}

async function generateUniqueProductSlug(
  supabase: any,
  baseSlugSource: string,
  sku: string,
  excludeProductId?: string
): Promise<string> {
  const base = slugify(baseSlugSource, "product");
  const candidates = [base, `${base}-${slugify(sku, "sku")}`];

  for (const candidate of candidates) {
    const { data: clash } = await supabase
      .from("products")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();

    if (!clash || (excludeProductId && clash.id === excludeProductId)) {
      return candidate;
    }
  }

  return `${base}-${Date.now().toString().slice(-5)}`;
}

export async function getAdminProductsAction(): Promise<DemoProduct[]> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return [];
  }

  try {
    return await fetchAdminProductsFromSupabase();
  } catch (err) {
    console.error("getAdminProductsAction error:", err);
    return [];
  }
}

export async function saveProductAction(product: DemoProduct): Promise<DemoProduct[]> {
  await requireAdminOrStaff();

  const cleanTitle = (product.title || "").trim();
  const cleanSku = (product.sku || "").trim();
  if (!cleanTitle) {
    throw new Error("Product title is required.");
  }
  if (!cleanSku) {
    throw new Error("Product SKU is required.");
  }

  const basePriceFils = Math.round(Number(product.base_price_fils));
  if (!Number.isFinite(basePriceFils) || basePriceFils < 0) {
    throw new Error("Valid base price in AED is required.");
  }

  const hasSalePrice =
    product.sale_price_fils !== null &&
    product.sale_price_fils !== undefined &&
    Number(product.sale_price_fils) > 0;
  const salePriceFils = hasSalePrice ? Math.round(Number(product.sale_price_fils)) : null;

  if (salePriceFils !== null && (salePriceFils < 0 || salePriceFils >= basePriceFils)) {
    throw new Error("Sale price must be greater than 0 and lower than the base price.");
  }

  const stockQuantity = Math.round(Number(product.stock_quantity));
  if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
    throw new Error("Stock quantity cannot be negative.");
  }

  const supabase = createAdminClient();

  let existingRow: { id: string; slug: string } | null = null;
  if (isValidUuid(product.id)) {
    const { data: found, error: lookupErr } = await (supabase.from("products") as any)
      .select("id, slug")
      .eq("id", product.id)
      .maybeSingle();

    if (lookupErr) {
      throw new Error(`Failed to verify existing product: ${lookupErr.message}`);
    }
    if (!found) {
      throw new Error("This product no longer exists in Supabase. Please refresh the list.");
    }
    existingRow = found;
  }

  // Ensure SKU is not already taken by another product
  const { data: skuConflict } = await (supabase.from("products") as any)
    .select("id")
    .eq("sku", cleanSku)
    .maybeSingle();

  if (skuConflict && skuConflict.id !== existingRow?.id) {
    throw new Error(`SKU "${cleanSku}" is already assigned to another product.`);
  }

  const cleanCategoryName = (product.category_name || "").trim();
  if (!cleanCategoryName || cleanCategoryName.toLowerCase() === "general") {
    throw new Error("Please select or create a category for this product.");
  }

  const cleanBrandName = (product.brand_name || "").trim();
  if (!cleanBrandName || cleanBrandName.toLowerCase() === "generic") {
    throw new Error("Please select or create a brand for this product.");
  }

  const [categoryId, brandId] = await Promise.all([
    ensureTaxonomyId(
      supabase,
      "categories",
      cleanCategoryName,
      CATEGORY_SLUG_MAP
    ),
    ensureTaxonomyId(supabase, "brands", cleanBrandName),
  ]);

  const desiredSlug = existingRow ? product.slug || cleanTitle : cleanTitle;
  const finalSlug = await generateUniqueProductSlug(
    supabase,
    desiredSlug,
    cleanSku,
    existingRow?.id
  );

  const payload = {
    category_id: categoryId,
    brand_id: brandId,
    title: cleanTitle,
    slug: finalSlug,
    sku: cleanSku,
    base_price_fils: basePriceFils,
    sale_price_fils: salePriceFils,
    stock_quantity: stockQuantity,
    short_description: (product.short_description || "").trim(),
    description: (product.description || "").trim(),
    is_published: true,
    is_featured: Boolean(product.is_featured),
    is_deal: Boolean(product.is_deal),
    warranty_type:
      (product.warranty_type || "").trim() || "Official UAE Distributor Warranty",
    warranty_months: Math.max(0, Math.round(Number(product.warranty_months) || 12)),
    specs: product.specs || {},
  };

  let savedId: string;
  if (existingRow) {
    const { data: updatedRow, error: updateErr } = await (supabase.from("products") as any)
      .update({
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingRow.id)
      .select("id")
      .single();

    if (updateErr || !updatedRow?.id) {
      throw new Error(
        `Failed to update product in Supabase: ${updateErr?.message || "Unknown error"}`
      );
    }
    savedId = updatedRow.id;
  } else {
    const { data: insertedRow, error: insertErr } = await (supabase.from("products") as any)
      .insert(payload)
      .select("id")
      .single();

    if (insertErr || !insertedRow?.id) {
      throw new Error(
        `Failed to create product in Supabase: ${insertErr?.message || "Unknown error"}`
      );
    }
    savedId = insertedRow.id;
  }

  // Sync product_images in Supabase
  const { error: deleteImgErr } = await (supabase.from("product_images") as any)
    .delete()
    .eq("product_id", savedId);

  if (deleteImgErr) {
    throw new Error(`Failed to update product images: ${deleteImgErr.message}`);
  }

  const validImages = (product.images || [])
    .filter((img) => img.url && img.url.trim().length > 0)
    .map((img, idx) => ({
      product_id: savedId,
      image_url: img.url.trim(),
      alt_text: (img.alt || cleanTitle).trim(),
      is_primary: idx === 0,
      display_order: idx,
    }));

  const imageRowsToInsert =
    validImages.length > 0
      ? validImages
      : [
          {
            product_id: savedId,
            image_url: DEFAULT_PRODUCT_IMAGE,
            alt_text: cleanTitle,
            is_primary: true,
            display_order: 0,
          },
        ];

  const { error: insertImgErr } = await (supabase.from("product_images") as any).insert(
    imageRowsToInsert
  );

  if (insertImgErr) {
    throw new Error(`Failed to save product images: ${insertImgErr.message}`);
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
  revalidatePath("/admin");
  revalidatePath("/catalogue");
  revalidatePath("/");
  revalidatePath(`/product/${finalSlug}`);
  if (existingRow?.slug && existingRow.slug !== finalSlug) {
    revalidatePath(`/product/${existingRow.slug}`);
  }

  return await fetchAdminProductsFromSupabase();
}

export async function deleteProductAction(id: string): Promise<DemoProduct[]> {
  await requireAdminOrStaff();

  const cleanId = (id || "").trim();
  if (!cleanId) {
    throw new Error("Product ID is required.");
  }

  const supabase = createAdminClient();
  const lookupQuery = isValidUuid(cleanId)
    ? (supabase.from("products") as any).select("id, slug").eq("id", cleanId).maybeSingle()
    : (supabase.from("products") as any).select("id, slug").eq("sku", cleanId).maybeSingle();

  const { data: target, error: findErr } = await lookupQuery;
  if (findErr) {
    throw new Error(`Failed to locate product in Supabase: ${findErr.message}`);
  }
  if (!target?.id) {
    throw new Error("Product not found in Supabase.");
  }

  const { error: delErr } = await (supabase.from("products") as any)
    .delete()
    .eq("id", target.id);

  if (delErr) {
    throw new Error(`Failed to delete product from Supabase: ${delErr.message}`);
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
  revalidatePath("/admin");
  revalidatePath("/catalogue");
  revalidatePath("/");
  if (target.slug) {
    revalidatePath(`/product/${target.slug}`);
  }

  return await fetchAdminProductsFromSupabase();
}

/**
 * Uploads a product image directly to Supabase Storage ('products' bucket)
 * and returns the permanent CDN public URL.
 */
export async function uploadProductImageAction(formData: FormData): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  try {
    await requireAdminOrStaff();

    const file = formData.get("file") as File | null;
    if (!file) {
      return { success: false, error: "No image file provided" };
    }

    if (!file.type.startsWith("image/")) {
      return {
        success: false,
        error: "Only image files (JPEG, PNG, WebP, GIF, AVIF) are allowed",
      };
    }

    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return { success: false, error: "Image size exceeds 10MB limit" };
    }

    const supabase = createAdminClient();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const cleanFileName = `prod_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
    const storagePath = `catalog/${cleanFileName}`;

    const { error } = await supabase.storage.from("products").upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

    if (error) {
      console.error("Supabase Storage upload error:", error);
      return { success: false, error: error.message };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("products").getPublicUrl(storagePath);

    return {
      success: true,
      url: publicUrl,
    };
  } catch (err: any) {
    console.error("Upload server action error:", err);
    return {
      success: false,
      error: err?.message || "Failed to upload image to Supabase Storage",
    };
  }
}
