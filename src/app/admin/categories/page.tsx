"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Layers,
  Plus,
  Trash2,
  Edit2,
  Tag,
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  X,
  Package,
} from "lucide-react";
import { formatAED } from "@/lib/utils";
import {
  getAdminCategoriesDataAction,
  saveCategoryAction,
  deleteCategoryAction,
  saveBrandAction,
  deleteBrandAction,
  type AdminCategoryRecord,
  type AdminBrandRecord,
  type CategoryProductSummary,
} from "@/app/actions/admin-categories";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = React.useState<AdminCategoryRecord[]>([]);
  const [brands, setBrands] = React.useState<AdminBrandRecord[]>([]);
  const [uncategorizedProducts, setUncategorizedProducts] = React.useState<
    CategoryProductSummary[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [pageError, setPageError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [expandedCatIds, setExpandedCatIds] = React.useState<Record<string, boolean>>({});
  const [deletingKey, setDeletingKey] = React.useState<string | null>(null);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<AdminCategoryRecord | null>(null);
  const [catName, setCatName] = React.useState("");
  const [catSlug, setCatSlug] = React.useState("");
  const [catDesc, setCatDesc] = React.useState("");
  const [catOrder, setCatOrder] = React.useState("0");
  const [catFeatured, setCatFeatured] = React.useState(false);
  const [catSaving, setCatSaving] = React.useState(false);
  const [catError, setCatError] = React.useState<string | null>(null);

  // Brand modal state
  const [brandModalOpen, setBrandModalOpen] = React.useState(false);
  const [editingBrand, setEditingBrand] = React.useState<AdminBrandRecord | null>(null);
  const [brandName, setBrandName] = React.useState("");
  const [brandSlug, setBrandSlug] = React.useState("");
  const [brandFeatured, setBrandFeatured] = React.useState(false);
  const [brandSaving, setBrandSaving] = React.useState(false);
  const [brandError, setBrandError] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const applyData = (data: {
    categories: AdminCategoryRecord[];
    brands: AdminBrandRecord[];
    uncategorizedProducts: CategoryProductSummary[];
  }) => {
    setCategories(data.categories);
    setBrands(data.brands);
    setUncategorizedProducts(data.uncategorizedProducts);

    // Automatically expand categories that contain products
    setExpandedCatIds((prev) => {
      const next = { ...prev };
      for (const c of data.categories) {
        if (next[c.id] === undefined && c.productCount > 0) {
          next[c.id] = true;
        }
      }
      return next;
    });
  };

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const data = await getAdminCategoriesDataAction();
      applyData(data);
    } catch (err: any) {
      setPageError(err?.message || "Failed to load categories and brands from Supabase.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleExpand = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Category CRUD Handlers
  const openCreateCategory = () => {
    setEditingCategory(null);
    setCatName("");
    setCatSlug("");
    setCatDesc("");
    setCatOrder(String(categories.length));
    setCatFeatured(false);
    setCatError(null);
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: AdminCategoryRecord) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatDesc(cat.description);
    setCatOrder(String(cat.display_order));
    setCatFeatured(cat.is_featured);
    setCatError(null);
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatSaving(true);
    setCatError(null);
    try {
      const data = await saveCategoryAction({
        id: editingCategory?.id,
        name: catName,
        slug: catSlug || undefined,
        description: catDesc,
        display_order: Number(catOrder) || 0,
        is_featured: catFeatured,
      });
      applyData(data);
      setCatModalOpen(false);
      showToast(editingCategory ? "Category updated in Supabase." : "Category created in Supabase.");
    } catch (err: any) {
      setCatError(err?.message || "Failed to save category.");
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: AdminCategoryRecord) => {
    const warn =
      cat.productCount > 0
        ? `Category "${cat.name}" currently contains ${cat.productCount} product(s). Deleting it will leave those products uncategorized. Continue?`
        : `Delete empty category "${cat.name}" from Supabase?`;
    if (!confirm(warn)) return;

    setDeletingKey(`cat-${cat.id}`);
    setPageError(null);
    try {
      const data = await deleteCategoryAction(cat.id);
      applyData(data);
      showToast(`Category "${cat.name}" deleted.`);
    } catch (err: any) {
      setPageError(err?.message || "Failed to delete category.");
    } finally {
      setDeletingKey(null);
    }
  };

  // Brand CRUD Handlers
  const openCreateBrand = () => {
    setEditingBrand(null);
    setBrandName("");
    setBrandSlug("");
    setBrandFeatured(false);
    setBrandError(null);
    setBrandModalOpen(true);
  };

  const openEditBrand = (b: AdminBrandRecord) => {
    setEditingBrand(b);
    setBrandName(b.name);
    setBrandSlug(b.slug);
    setBrandFeatured(b.is_featured);
    setBrandError(null);
    setBrandModalOpen(true);
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandSaving(true);
    setBrandError(null);
    try {
      const data = await saveBrandAction({
        id: editingBrand?.id,
        name: brandName,
        slug: brandSlug || undefined,
        is_featured: brandFeatured,
      });
      applyData(data);
      setBrandModalOpen(false);
      showToast(editingBrand ? "Brand updated in Supabase." : "Brand created in Supabase.");
    } catch (err: any) {
      setBrandError(err?.message || "Failed to save brand.");
    } finally {
      setBrandSaving(false);
    }
  };

  const handleDeleteBrand = async (b: AdminBrandRecord) => {
    const warn =
      b.productCount > 0
        ? `Brand "${b.name}" is linked to ${b.productCount} product(s). Deleting it will unlink those products from the brand. Continue?`
        : `Delete brand "${b.name}" from Supabase?`;
    if (!confirm(warn)) return;

    setDeletingKey(`brand-${b.id}`);
    setPageError(null);
    try {
      const data = await deleteBrandAction(b.id);
      applyData(data);
      showToast(`Brand "${b.name}" deleted.`);
    } catch (err: any) {
      setPageError(err?.message || "Failed to delete brand.");
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-cyan-500 text-black font-semibold text-xs shadow-2xl">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-black text-foreground">
            Categories & Brands
          </h1>
          <p className="text-xs text-muted-foreground">
            Live Supabase taxonomies with exact product counts and grouped products per category.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border/80 text-xs font-semibold hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/products"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 text-black text-xs font-bold hover:bg-cyan-400"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Manage Products</span>
          </Link>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{pageError}</span>
          </div>
          <button onClick={() => setPageError(null)} aria-label="Dismiss error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Uncategorized Products Notice */}
      {!loading && uncategorizedProducts.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-400">
                Uncategorized Products ({uncategorizedProducts.length})
              </h3>
              <p className="text-xs text-muted-foreground">
                These products do not have a category assigned yet. Edit them in Products to assign them to a category.
              </p>
            </div>
            <Link
              href="/admin/products"
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold hover:bg-amber-500/25 self-start sm:self-auto"
            >
              Assign Categories
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {uncategorizedProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-card border border-border/60 text-xs"
              >
                <div className="relative w-9 h-9 rounded-lg bg-muted/40 overflow-hidden flex-shrink-0">
                  <Image src={p.image_url} alt={p.title} fill className="object-contain p-0.5" sizes="36px" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground truncate">{p.title}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">
                    {p.sku} • {formatAED(p.sale_price_fils || p.base_price_fils)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
          <span>Loading live Supabase categories & brands...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Categories Panel */}
          <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Categories ({categories.length})</span>
              </h2>
              <button
                onClick={openCreateCategory}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/20"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Category</span>
              </button>
            </div>

            {categories.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-2 border border-dashed border-border/70 rounded-xl">
                <p className="font-semibold text-foreground">No categories in Supabase yet.</p>
                <p>Click &quot;Add Category&quot; or create a product under a category in Products.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/40 text-xs">
                {categories.map((cat) => {
                  const isExpanded = !!expandedCatIds[cat.id];
                  return (
                    <div key={cat.id} className="py-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-foreground truncate">
                              {cat.name}
                            </h4>
                            <Link
                              href={`/catalogue?category=${cat.slug}`}
                              target="_blank"
                              className="text-muted-foreground hover:text-cyan-400"
                              title="View category in storefront"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                          <p className="text-[11px] font-mono text-muted-foreground">
                            slug: /catalogue?category={cat.slug}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleExpand(cat.id)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors ${
                              cat.productCount > 0
                                ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <span>
                              {cat.productCount === 1
                                ? "1 product"
                                : `${cat.productCount} products`}
                            </span>
                            {cat.productCount > 0 &&
                              (isExpanded ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              ))}
                          </button>

                          <button
                            onClick={() => openEditCategory(cat)}
                            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-cyan-400"
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat)}
                            disabled={deletingKey === `cat-${cat.id}`}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive disabled:opacity-40"
                            aria-label={`Delete ${cat.name}`}
                          >
                            {deletingKey === `cat-${cat.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Products inside this category */}
                      {isExpanded && (
                        <div className="pl-3 border-l-2 border-cyan-500/30 space-y-1.5">
                          {cat.products.length === 0 ? (
                            <p className="text-[11px] text-muted-foreground italic">
                              No products in this category yet.
                            </p>
                          ) : (
                            cat.products.map((prod) => (
                              <div
                                key={prod.id}
                                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-muted/30 border border-border/50"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="relative w-8 h-8 rounded-md bg-background p-0.5 flex-shrink-0 overflow-hidden">
                                    <Image
                                      src={prod.image_url}
                                      alt={prod.title}
                                      fill
                                      className="object-contain"
                                      sizes="32px"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/product/${prod.slug}`}
                                      target="_blank"
                                      className="font-semibold text-foreground hover:text-cyan-400 truncate block"
                                    >
                                      {prod.title}
                                    </Link>
                                    <span className="text-[10px] font-mono text-muted-foreground">
                                      {prod.sku} • Stock: {prod.stock_quantity}
                                    </span>
                                  </div>
                                </div>
                                <span className="font-mono font-bold text-foreground flex-shrink-0">
                                  {formatAED(prod.sale_price_fils || prod.base_price_fils)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Brands Panel */}
          <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                <Tag className="w-4 h-4 text-violet-400" />
                <span>Authorized Brands ({brands.length})</span>
              </h2>
              <button
                onClick={openCreateBrand}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-500/10 text-violet-400 border border-violet-500/30 text-xs font-semibold hover:bg-violet-500/20"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Brand</span>
              </button>
            </div>

            {brands.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-2 border border-dashed border-border/70 rounded-xl">
                <p className="font-semibold text-foreground">No brands in Supabase yet.</p>
                <p>Click &quot;Add Brand&quot; or create a product with a brand in Products.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/40 text-xs">
                {brands.map((brand) => (
                  <div key={brand.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-foreground truncate">{brand.name}</h4>
                        <Link
                          href={`/catalogue?brand=${brand.slug}`}
                          target="_blank"
                          className="text-muted-foreground hover:text-violet-400"
                          title="View brand in storefront"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                      <p className="text-[11px] font-mono text-muted-foreground">
                        slug: /catalogue?brand={brand.slug}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          brand.productCount > 0
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {brand.productCount === 1
                          ? "1 product"
                          : `${brand.productCount} products`}
                      </span>
                      <button
                        onClick={() => openEditBrand(brand)}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-cyan-400"
                        aria-label={`Edit ${brand.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteBrand(brand)}
                        disabled={deletingKey === `brand-${brand.id}`}
                        className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive disabled:opacity-40"
                        aria-label={`Delete ${brand.name}`}
                      >
                        {deletingKey === `brand-${brand.id}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-card border border-border/80 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <h2 className="font-heading font-bold text-base text-foreground">
                {editingCategory ? "Edit Category" : "Create Category (Supabase)"}
              </h2>
              <button
                onClick={() => setCatModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {catError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{catError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCategory} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Smartphones"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">URL Slug</label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={catSlug}
                    onChange={(e) => setCatSlug(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Display Order</label>
                  <input
                    type="number"
                    min="0"
                    value={catOrder}
                    onChange={(e) => setCatOrder(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Short description"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={catFeatured}
                  onChange={(e) => setCatFeatured(e.target.checked)}
                  className="accent-cyan-500"
                />
                <span className="font-semibold">Featured category</span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border/70 hover:bg-muted font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={catSaving}
                  className="px-5 py-2 rounded-xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {catSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingCategory ? "Update Category" : "Save Category"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brand Modal */}
      {brandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-card border border-border/80 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <h2 className="font-heading font-bold text-base text-foreground">
                {editingBrand ? "Edit Brand" : "Create Brand (Supabase)"}
              </h2>
              <button
                onClick={() => setBrandModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {brandError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{brandError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBrand} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Brand Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apple"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">URL Slug</label>
                <input
                  type="text"
                  placeholder="Auto-generated if blank"
                  value={brandSlug}
                  onChange={(e) => setBrandSlug(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={brandFeatured}
                  onChange={(e) => setBrandFeatured(e.target.checked)}
                  className="accent-violet-500"
                />
                <span className="font-semibold">Featured brand</span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBrandModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border/70 hover:bg-muted font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={brandSaving}
                  className="px-5 py-2 rounded-xl bg-violet-500 text-white font-bold hover:bg-violet-400 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {brandSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingBrand ? "Update Brand" : "Save Brand"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
