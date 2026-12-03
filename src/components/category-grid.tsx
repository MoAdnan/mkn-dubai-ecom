import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Layers } from "lucide-react";
import type { LiveCategory } from "@/lib/services/products";

interface CategoryGridProps {
  categories: LiveCategory[];
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  return (
    <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="font-heading text-2xl sm:text-3xl font-black text-foreground">
            Shop by Category
          </h2>
          <p className="text-sm text-muted-foreground">
            Browse pre-owned mobiles, gaming electronics, and accessories from our verified Dubai stock.
          </p>
        </div>
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-1 text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          <span>View All Products</span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-border/70 bg-card/50 p-10 text-center space-y-2">
          <Layers className="w-8 h-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            No categories published yet
          </p>
          <p className="text-xs text-muted-foreground">
            Categories will appear here automatically once created in the admin catalog.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/catalogue?category=${category.slug}`}
              className="group relative rounded-2xl bg-card border border-border/70 overflow-hidden hover:border-cyan-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/10 flex flex-col"
            >
              <div className="relative aspect-square w-full bg-muted/40 overflow-hidden">
                <Image
                  src={category.image_url || "/placeholder.png"}
                  alt={category.name}
                  fill
                  sizes="(max-width: 768px) 50vw, 16vw"
                  className="object-cover group-hover:scale-110 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-80" />
              </div>

              <div className="p-3.5 space-y-0.5">
                <h3 className="font-heading font-bold text-sm text-foreground group-hover:text-cyan-400 transition-colors">
                  {category.name}
                </h3>
                <p
                  className={`text-xs ${
                    category.count > 0 ? "text-cyan-400 font-medium" : "text-muted-foreground"
                  }`}
                >
                  {category.count === 1 ? "1 product" : `${category.count} products`}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

