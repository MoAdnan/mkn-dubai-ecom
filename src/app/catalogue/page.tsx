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
  title: `Electronics Catalogue | ${BRAND.brandName}`,
  description:
    "Explore Dubai's premier collection of flagship smartphones, gaming laptops, premium audio, and wearables with official UAE warranty.",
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

