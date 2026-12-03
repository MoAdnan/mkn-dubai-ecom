import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getProducts,
  getCategoriesWithCounts,
  getBrandsWithCounts,
} from "@/lib/services/products";
import { CatalogueView } from "@/components/catalogue-view";
import { BRAND } from "@/lib/config/brand";

export const metadata: Metadata = {
  title: `Pre-Owned Mobiles, Gaming & Accessories | ${BRAND.brandName}`,
  description:
    "Explore Dubai's curated collection of quality-tested pre-owned smartphones, gaming consoles & electronics, and mobile & gaming accessories with store warranty across the UAE.",
};

async function CatalogueContent() {
  const [products, categories, brands] = await Promise.all([
    getProducts(),
    getCategoriesWithCounts(),
    getBrandsWithCounts(),
  ]);

  return (
    <CatalogueView
      initialProducts={products}
      categories={categories}
      brands={brands}
    />
  );
}

export default function CataloguePage() {
  return (
    <main className="min-h-screen py-4">
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-20 text-center text-muted-foreground animate-pulse">
            Loading electronics catalogue...
          </div>
        }
      >
        <CatalogueContent />
      </Suspense>
    </main>
  );
}

