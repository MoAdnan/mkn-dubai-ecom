import { createClient } from "@/lib/supabase/client";
import type { DemoProduct } from "@/lib/products-data";

export const DEFAULT_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1000&q=80";

export interface GetProductsParams {
  category?: string;
  brand?: string;
  minPriceFils?: number;
  maxPriceFils?: number;
  search?: string;
  sort?: "featured" | "price_asc" | "price_desc" | "rating" | "newest";
  dealsOnly?: boolean;
}

export function mapSupabaseProductRow(p: any): DemoProduct {
  const sortedImages = [...(p.product_images || [])]
    .filter((img: any) => img.image_url && String(img.image_url).trim().length > 0)
    .sort((a: any, b: any) => {
      if (Boolean(a.is_primary) !== Boolean(b.is_primary)) {
        return a.is_primary ? -1 : 1;
      }
      return (Number(a.display_order) || 0) - (Number(b.display_order) || 0);
    })
    .map((img: any, idx: number) => ({
      url: String(img.image_url).trim(),
      alt: img.alt_text || p.title,
      is_primary: img.is_primary ?? idx === 0,
    }));

  return {
    id: p.id,
    category_id: p.category_id || "",
    category_name: p.categories?.name || "General",
    category_slug: p.categories?.slug || "general",
    brand_id: p.brand_id || "",
    brand_name: p.brands?.name || "Generic",
    brand_slug: p.brands?.slug || "generic",
    title: p.title,
    slug: p.slug,
    short_description: p.short_description || "",
    description: p.description || "",
    sku: p.sku,
    base_price_fils: Number(p.base_price_fils) || 0,
    sale_price_fils:
      p.sale_price_fils !== null && p.sale_price_fils !== undefined
        ? Number(p.sale_price_fils)
        : null,
    stock_quantity: Number(p.stock_quantity) || 0,
    rating: Number(p.rating) || 5.0,
    reviews_count: Number(p.reviews_count) || 0,
    is_featured: Boolean(p.is_featured),
    is_deal: Boolean(p.is_deal),
    warranty_months: Number(p.warranty_months) || 12,
    warranty_type: p.warranty_type || "Official UAE Distributor Warranty",
    images:
      sortedImages.length > 0
        ? sortedImages
        : [
            {
              url: DEFAULT_PRODUCT_IMAGE,
              alt: p.title,
              is_primary: true,
            },
          ],
    variants: (p.product_variants || []).map((v: any) => ({
      id: v.id,
      title: v.title,
      sku: v.sku,
      price_fils: Number(v.price_fils) || 0,
      sale_price_fils:
        v.sale_price_fils !== null && v.sale_price_fils !== undefined
          ? Number(v.sale_price_fils)
          : null,
      stock: Number(v.stock_quantity) || 0,
      color: v.color,
      storage: v.storage,
    })),
    specs: p.specs || {},
  };
}

export async function getProducts(params: GetProductsParams = {}): Promise<DemoProduct[]> {
  try {
    const supabase = createClient();
    let query = supabase
      .from("products")
      .select(`
        *,
        categories (id, name, slug),
        brands (id, name, slug),
        product_images (image_url, alt_text, is_primary, display_order),
        product_variants (id, title, sku, price_fils, sale_price_fils, stock_quantity, color, storage)
      `)
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (params.dealsOnly) {
      query = query.eq("is_deal", true);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("Supabase products query error:", error.message);
      return [];
    }

    if (!data || data.length === 0) {
      return [];
    }

    const mapped: DemoProduct[] = data.map(mapSupabaseProductRow);
    return filterDemoProducts(mapped, params);
  } catch (err) {
    console.error("Products service error:", err);
    return [];
  }
}

export interface LiveCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_featured: boolean;
  count: number;
}

export interface LiveBrand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  is_featured: boolean;
  count: number;
}

export async function getCategoriesWithCounts(): Promise<LiveCategory[]> {
  try {
    const supabase = createClient();
    const [{ data: categoriesData, error: catErr }, { data: productsData, error: prodErr }] =
      await Promise.all([
        (supabase.from("categories") as any)
          .select("id, name, slug, description, image_url, display_order, is_featured")
          .order("display_order", { ascending: true })
          .order("name", { ascending: true }),
        (supabase.from("products") as any)
          .select("id, category_id, product_images(image_url, is_primary, display_order)")
          .eq("is_published", true),
      ]);

    if (catErr) {
      console.warn("Supabase categories query error:", catErr.message);
    }
    if (prodErr) {
      console.warn("Supabase category product counts query error:", prodErr.message);
    }

    const countsByCategoryId = new Map<string, number>();
    const firstImageByCategoryId = new Map<string, string>();
    let uncategorizedCount = 0;
    let uncategorizedFirstImage: string | null = null;

    for (const prod of productsData || []) {
      const sortedImgs = [...(prod.product_images || [])]
        .filter((img: any) => img.image_url && String(img.image_url).trim().length > 0)
        .sort((a: any, b: any) => (a.is_primary ? -1 : b.is_primary ? 1 : 0));
      const thumb = sortedImgs[0]?.image_url ? String(sortedImgs[0].image_url).trim() : null;

      if (prod.category_id) {
        countsByCategoryId.set(
          prod.category_id,
          (countsByCategoryId.get(prod.category_id) || 0) + 1
        );
        if (thumb && !firstImageByCategoryId.has(prod.category_id)) {
          firstImageByCategoryId.set(prod.category_id, thumb);
        }
      } else {
        uncategorizedCount += 1;
        if (thumb && !uncategorizedFirstImage) {
          uncategorizedFirstImage = thumb;
        }
      }
    }

    const result: LiveCategory[] = (categoriesData || []).map((cat: any) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description || null,
      image_url:
        cat.image_url?.trim() ||
        firstImageByCategoryId.get(cat.id) ||
        DEFAULT_PRODUCT_IMAGE,
      display_order: Number(cat.display_order) || 0,
      is_featured: Boolean(cat.is_featured),
      count: countsByCategoryId.get(cat.id) || 0,
    }));

    if (uncategorizedCount > 0) {
      result.push({
        id: "uncategorized",
        name: "General",
        slug: "general",
        description: "Uncategorized products",
        image_url: uncategorizedFirstImage || DEFAULT_PRODUCT_IMAGE,
        display_order: 9999,
        is_featured: false,
        count: uncategorizedCount,
      });
    }

    return result;
  } catch (err) {
    console.error("getCategoriesWithCounts error:", err);
    return [];
  }
}

export async function getBrandsWithCounts(): Promise<LiveBrand[]> {
  try {
    const supabase = createClient();
    const [{ data: brandsData, error: brandErr }, { data: productsData, error: prodErr }] =
      await Promise.all([
        (supabase.from("brands") as any)
          .select("id, name, slug, logo_url, is_featured")
          .order("name", { ascending: true }),
        (supabase.from("products") as any)
          .select("id, brand_id")
          .eq("is_published", true),
      ]);

    if (brandErr) {
      console.warn("Supabase brands query error:", brandErr.message);
    }
    if (prodErr) {
      console.warn("Supabase brand product counts query error:", prodErr.message);
    }

    const countsByBrandId = new Map<string, number>();
    let unbrandedCount = 0;

    for (const prod of productsData || []) {
      if (prod.brand_id) {
        countsByBrandId.set(prod.brand_id, (countsByBrandId.get(prod.brand_id) || 0) + 1);
      } else {
        unbrandedCount += 1;
      }
    }

    const result: LiveBrand[] = (brandsData || []).map((b: any) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      logo_url: b.logo_url || null,
      is_featured: Boolean(b.is_featured),
      count: countsByBrandId.get(b.id) || 0,
    }));

    if (unbrandedCount > 0) {
      result.push({
        id: "unbranded",
        name: "Generic",
        slug: "generic",
        logo_url: null,
        is_featured: false,
        count: unbrandedCount,
      });
    }

    return result;
  } catch (err) {
    console.error("getBrandsWithCounts error:", err);
    return [];
  }
}

export async function getProductBySlug(slug: string): Promise<DemoProduct | null> {
  const all = await getProducts();
  const found = all.find((p) => p.slug === slug);
  return found || null;
}

export async function getFeaturedProducts(): Promise<DemoProduct[]> {
  const all = await getProducts();
  const featured = all.filter((p) => p.is_featured);
  if (featured.length > 0) return featured;
  return all.slice(0, 8);
}

export async function getDealProducts(): Promise<DemoProduct[]> {
  const all = await getProducts();
  const deals = all.filter((p) => p.is_deal);
  if (deals.length > 0) return deals;
  const saleProducts = all.filter(
    (p) => p.sale_price_fils !== null && p.sale_price_fils !== undefined
  );
  if (saleProducts.length > 0) return saleProducts;
  return all.slice(0, 4);
}

function filterDemoProducts(products: DemoProduct[], params: GetProductsParams): DemoProduct[] {
  let list = [...products];

  if (params.category && params.category !== "all") {
    list = list.filter((p) => p.category_slug.toLowerCase() === params.category!.toLowerCase());
  }

  if (params.brand && params.brand !== "all") {
    list = list.filter((p) => p.brand_slug.toLowerCase() === params.brand!.toLowerCase());
  }

  if (params.search) {
    const q = params.search.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.brand_name.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        p.short_description.toLowerCase().includes(q)
    );
  }

  if (params.minPriceFils !== undefined) {
    list = list.filter((p) => (p.sale_price_fils || p.base_price_fils) >= params.minPriceFils!);
  }

  if (params.maxPriceFils !== undefined) {
    list = list.filter((p) => (p.sale_price_fils || p.base_price_fils) <= params.maxPriceFils!);
  }

  if (params.dealsOnly) {
    list = list.filter((p) => p.is_deal);
  }

  // Sorting
  switch (params.sort) {
    case "price_asc":
      list.sort((a, b) => (a.sale_price_fils || a.base_price_fils) - (b.sale_price_fils || b.base_price_fils));
      break;
    case "price_desc":
      list.sort((a, b) => (b.sale_price_fils || b.base_price_fils) - (a.sale_price_fils || a.base_price_fils));
      break;
    case "rating":
      list.sort((a, b) => b.rating - a.rating);
      break;
    case "newest":
      break;
    case "featured":
    default:
      list.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
      break;
  }

  return list;
}
