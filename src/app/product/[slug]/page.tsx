import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Script from "next/script";
import { getProductBySlug, getProducts } from "@/lib/services/products";
import { DEMO_PRODUCTS, type DemoProduct } from "@/lib/products-data";
import { ProductDetailView } from "@/components/product-detail-view";
import { filsToAED } from "@/lib/utils";
import { BRAND } from "@/lib/config/brand";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const products = await getProducts();
  if (products.length > 0) {
    return products.map((p) => ({ slug: p.slug }));
  }
  return [{ slug: "preview" }];
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return { title: `Product Not Found | ${BRAND.brandName}` };
  }

  const priceAED = filsToAED(product.sale_price_fils || product.base_price_fils);

  return {
    title: `${product.title} | Pre-Owned Mobiles, Gaming & Accessories Dubai`,
    description: `${product.short_description} Available now for AED ${priceAED} at ${BRAND.brandName} — quality-tested pre-owned mobiles, gaming electronics & accessories with store warranty and fast UAE delivery.`,
    openGraph: {
      title: `${product.title} - ${BRAND.fullName}`,
      description: product.short_description,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : [],
    },
  };
}

async function ProductContent({ slug }: { slug: string }) {
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const allProducts = await getProducts();
  const related = allProducts.filter(
    (p) => p.category_slug === product.category_slug && p.id !== product.id
  );

  const priceAED = filsToAED(product.sale_price_fils || product.base_price_fils);

  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.title,
    image: product.images.map((img) => img.url),
    description: product.short_description,
    sku: product.sku,
    brand: {
      "@type": "Brand",
      name: product.brand_name,
    },
    offers: {
      "@type": "Offer",
      url: `${BRAND.sitemapDomain}/product/${product.slug}`,
      priceCurrency: "AED",
      price: priceAED,
      priceValidUntil: "2027-12-31",
      itemCondition: product.category_slug.includes("accessor")
        ? "https://schema.org/NewCondition"
        : "https://schema.org/UsedCondition",
      availability:
        product.stock_quantity > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: BRAND.legalName,
      },
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: product.rating.toString(),
      reviewCount: product.reviews_count.toString(),
    },
  };

  return (
    <>
      <Script
        id={`product-jsonld-${product.id}`}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailView product={product} relatedProducts={related} />
    </>
  );
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  return (
    <main className="min-h-screen">
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-24 text-center text-muted-foreground animate-pulse">
            Loading product details...
          </div>
        }
      >
        <ProductContent slug={slug} />
      </Suspense>
    </main>
  );
}
