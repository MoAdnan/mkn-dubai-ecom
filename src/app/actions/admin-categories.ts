"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserAction } from "@/app/actions/auth";
import { isValidUuid } from "@/lib/services/auth-service";
import { DEFAULT_PRODUCT_IMAGE } from "@/lib/services/products";
import { createAdminClient } from "@/lib/supabase/server";

export interface CategoryProductSummary {
  id: string;
  title: string;
  slug: string;
  sku: string;
  base_price_fils: number;
  sale_price_fils: number | null;
  stock_quantity: number;
  is_published: boolean;
  image_url: string;
}

export interface AdminCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  display_order: number;
  is_featured: boolean;
  productCount: number;
  products: CategoryProductSummary[];
}

export interface AdminBrandRecord {
  id: string;
  name: string;
  slug: string;
  logo_url: string;
  is_featured: boolean;
  productCount: number;
}

export interface AdminCategoriesData {
  categories: AdminCategoryRecord[];
  brands: AdminBrandRecord[];
  uncategorizedProducts: CategoryProductSummary[];
}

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

function summarizeProductRow(p: any): CategoryProductSummary {
  const sortedImgs = [...(p.product_images || [])]
    .filter((img: any) => img.image_url && String(img.image_url).trim().length > 0)
    .sort((a: any, b: any) => (a.is_primary ? -1 : b.is_primary ? 1 : 0));

  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    sku: p.sku,
    base_price_fils: Number(p.base_price_fils) || 0,
    sale_price_fils:
      p.sale_price_fils !== null && p.sale_price_fils !== undefined
        ? Number(p.sale_price_fils)
        : null,
    stock_quantity: Number(p.stock_quantity) || 0,
    is_published: Boolean(p.is_published),
    image_url: sortedImgs[0]?.image_url
      ? String(sortedImgs[0].image_url).trim()
      : DEFAULT_PRODUCT_IMAGE,
  };
}

async function fetchAdminCategoriesData(): Promise<AdminCategoriesData> {
  const supabase = createAdminClient();

  const [
    { data: categoriesRows, error: catErr },
    { data: brandsRows, error: brandErr },
    { data: productsRows, error: prodErr },
  ] = await Promise.all([
    (supabase.from("categories") as any)
      .select("*")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    (supabase.from("brands") as any).select("*").order("name", { ascending: true }),
    (supabase.from("products") as any)
      .select(
        "id, title, slug, sku, category_id, brand_id, base_price_fils, sale_price_fils, stock_quantity, is_published, product_images(image_url, is_primary, display_order)"
      )
      .order("created_at", { ascending: false }),
  ]);

  if (catErr) throw new Error(`Failed to fetch categories: ${catErr.message}`);
  if (brandErr) throw new Error(`Failed to fetch brands: ${brandErr.message}`);
  if (prodErr) throw new Error(`Failed to fetch products: ${prodErr.message}`);

  const productsByCategory = new Map<string, CategoryProductSummary[]>();
  const countsByBrand = new Map<string, number>();
  const uncategorizedProducts: CategoryProductSummary[] = [];

  for (const row of productsRows || []) {
    const summary = summarizeProductRow(row);
    if (row.category_id) {
      const existing = productsByCategory.get(row.category_id) || [];
      existing.push(summary);
      productsByCategory.set(row.category_id, existing);
    } else {
      uncategorizedProducts.push(summary);
    }

    if (row.brand_id) {
      countsByBrand.set(row.brand_id, (countsByBrand.get(row.brand_id) || 0) + 1);
    }
  }

  const categories: AdminCategoryRecord[] = (categoriesRows || []).map((c: any) => {
    const prods = productsByCategory.get(c.id) || [];
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || "",
      image_url: c.image_url || prods[0]?.image_url || "",
      display_order: Number(c.display_order) || 0,
      is_featured: Boolean(c.is_featured),
      productCount: prods.length,
      products: prods,
    };
  });

  const brands: AdminBrandRecord[] = (brandsRows || []).map((b: any) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    logo_url: b.logo_url || "",
    is_featured: Boolean(b.is_featured),
    productCount: countsByBrand.get(b.id) || 0,
  }));

  return { categories, brands, uncategorizedProducts };
}

export async function getAdminCategoriesDataAction(): Promise<AdminCategoriesData> {
  const user = await getCurrentUserAction();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return { categories: [], brands: [], uncategorizedProducts: [] };
  }
  return await fetchAdminCategoriesData();
}

export async function getStorefrontNavCategoriesAction(): Promise<
  { id: string; name: string; slug: string; count: number }[]
> {
  try {
    const supabase = createAdminClient();
    const [{ data: categoriesData }, { data: productsData }] = await Promise.all([
      (supabase.from("categories") as any)
        .select("id, name, slug, display_order")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true }),
      (supabase.from("products") as any)
        .select("id, category_id")
        .eq("is_published", true),
    ]);

    const counts = new Map<string, number>();
    for (const p of productsData || []) {
      if (p.category_id) {
        counts.set(p.category_id, (counts.get(p.category_id) || 0) + 1);
      }
    }

    return (categoriesData || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      count: counts.get(c.id) || 0,
    }));
  } catch {
    return [];
  }
}

export async function saveCategoryAction(input: {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  image_url?: string;
  display_order?: number;
  is_featured?: boolean;
}): Promise<AdminCategoriesData> {
  await requireAdminOrStaff();

  const cleanName = (input.name || "").trim();
  if (!cleanName) {
    throw new Error("Category name is required.");
  }

  const resolvedSlug = input.slug?.trim()
    ? slugify(input.slug, "cat")
    : CATEGORY_SLUG_MAP[cleanName.toLowerCase()] || slugify(cleanName, "cat");

  const supabase = createAdminClient();

  const isUpdate = Boolean(input.id && isValidUuid(input.id));
  const { data: slugConflict } = await (supabase.from("categories") as any)
    .select("id")
    .eq("slug", resolvedSlug)
    .maybeSingle();

  if (slugConflict && slugConflict.id !== input.id) {
    throw new Error(`A category with slug "${resolvedSlug}" already exists.`);
  }

  const payload = {
    name: cleanName,
    slug: resolvedSlug,
    description: (input.description || "").trim() || null,
    image_url: (input.image_url || "").trim() || null,
    display_order: Math.max(0, Math.round(Number(input.display_order) || 0)),
    is_featured: Boolean(input.is_featured),
  };

  if (isUpdate) {
    const { error } = await (supabase.from("categories") as any)
      .update(payload)
      .eq("id", input.id);
    if (error) {
      throw new Error(`Failed to update category: ${error.message}`);
    }
  } else {
    const { error } = await (supabase.from("categories") as any).insert(payload);
    if (error) {
      throw new Error(`Failed to create category: ${error.message}`);
    }
  }

  revalidatePath("/");
  revalidatePath("/catalogue");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");

  return await fetchAdminCategoriesData();
}

export async function deleteCategoryAction(id: string): Promise<AdminCategoriesData> {
  await requireAdminOrStaff();

  if (!isValidUuid(id)) {
    throw new Error("Invalid category ID.");
  }

  const supabase = createAdminClient();
  const { error } = await (supabase.from("categories") as any)
    .delete()
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to delete category: ${error.message}`);
  }

  revalidatePath("/");
  revalidatePath("/catalogue");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");

  return await fetchAdminCategoriesData();
}

export async function saveBrandAction(input: {
  id?: string;
  name: string;
  slug?: string;
  logo_url?: string;
  is_featured?: boolean;
}): Promise<AdminCategoriesData> {
  await requireAdminOrStaff();

  const cleanName = (input.name || "").trim();
  if (!cleanName) {
    throw new Error("Brand name is required.");
  }

  const resolvedSlug = input.slug?.trim()
    ? slugify(input.slug, "brand")
    : slugify(cleanName, "brand");

  const supabase = createAdminClient();

  const isUpdate = Boolean(input.id && isValidUuid(input.id));
  const { data: slugConflict } = await (supabase.from("brands") as any)
    .select("id")
    .eq("slug", resolvedSlug)
    .maybeSingle();

  if (slugConflict && slugConflict.id !== input.id) {
    throw new Error(`A brand with slug "${resolvedSlug}" already exists.`);
  }

  const payload = {
    name: cleanName,
    slug: resolvedSlug,
    logo_url: (input.logo_url || "").trim() || null,
    is_featured: Boolean(input.is_featured),
  };

  if (isUpdate) {
    const { error } = await (supabase.from("brands") as any)
      .update(payload)
      .eq("id", input.id);
    if (error) {
      throw new Error(`Failed to update brand: ${error.message}`);
    }
  } else {
    const { error } = await (supabase.from("brands") as any).insert(payload);
    if (error) {
      throw new Error(`Failed to create brand: ${error.message}`);
    }
  }

  revalidatePath("/");
  revalidatePath("/catalogue");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");

  return await fetchAdminCategoriesData();
}

export async function deleteBrandAction(id: string): Promise<AdminCategoriesData> {
  await requireAdminOrStaff();

  if (!isValidUuid(id)) {
    throw new Error("Invalid brand ID.");
  }

  const supabase = createAdminClient();
  const { error } = await (supabase.from("brands") as any).delete().eq("id", id);

  if (error) {
    throw new Error(`Failed to delete brand: ${error.message}`);
  }

  revalidatePath("/");
  revalidatePath("/catalogue");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");

  return await fetchAdminCategoriesData();
}

