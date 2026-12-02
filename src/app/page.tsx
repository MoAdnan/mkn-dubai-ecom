import { Suspense } from "react";
import { HeroSection } from "@/components/hero-section";
import { CategoryGrid } from "@/components/category-grid";
import { DealsStrip } from "@/components/deals-strip";
import { TrendingProducts } from "@/components/trending-products";
import { BrandStrip } from "@/components/brand-strip";
import { NewsletterSection } from "@/components/newsletter-section";
import {
  getFeaturedProducts,
  getDealProducts,
  getProducts,
  getCategoriesWithCounts,
  getBrandsWithCounts,
} from "@/lib/services/products";

async function HeroData() {
  const products = await getProducts();
  return <HeroSection products={products} />;
}

async function CategoriesData() {
  const categories = await getCategoriesWithCounts();
  return <CategoryGrid categories={categories} />;
}

async function DealsData() {
  const dealProducts = await getDealProducts();
  return <DealsStrip dealProducts={dealProducts} />;
}

async function TrendingData() {
  const featuredProducts = await getFeaturedProducts();
  return <TrendingProducts products={featuredProducts} />;
}

async function BrandsData() {
  const brands = await getBrandsWithCounts();
  return <BrandStrip brands={brands} />;
}

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* 1. Hero Section with Live Database Products */}
      <Suspense fallback={<HeroSection products={[]} />}>
        <HeroData />
      </Suspense>

      {/* 2. Categories Grid with Live Product Counts */}
      <Suspense
        fallback={
          <div className="py-12 max-w-7xl mx-auto px-4 text-center text-muted-foreground animate-pulse">
            Loading categories...
          </div>
        }
      >
        <CategoriesData />
      </Suspense>

      {/* 3. Limited-Time Dubai Deals Strip with Live Countdown */}
      <Suspense
        fallback={
          <div className="py-12 max-w-7xl mx-auto px-4 text-center text-muted-foreground animate-pulse">
            Loading Dubai tech deals...
          </div>
        }
      >
        <DealsData />
      </Suspense>

      {/* 4. Trending Electronics Flagship Collection */}
      <Suspense
        fallback={
          <div className="py-16 max-w-7xl mx-auto px-4 text-center text-muted-foreground animate-pulse">
            Loading trending electronics...
          </div>
        }
      >
        <TrendingData />
      </Suspense>

      {/* 5. Official Brand Partners */}
      <Suspense fallback={null}>
        <BrandsData />
      </Suspense>

      {/* 6. VIP Tech Club & AED 100 Voucher */}
      <NewsletterSection />
    </div>
  );
}
