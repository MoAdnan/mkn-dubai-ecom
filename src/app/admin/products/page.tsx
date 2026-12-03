"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Download,
  X,
  Loader2,
  CheckCircle2,
  UploadCloud,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { type DemoProduct } from "@/lib/products-data";
import { formatAED, aedToFils } from "@/lib/utils";
import { BRAND } from "@/lib/config/brand";
import {
  getAdminProductsAction,
  saveProductAction,
  deleteProductAction,
  uploadProductImageAction,
} from "@/app/actions/admin-products";
import { getAdminCategoriesDataAction } from "@/app/actions/admin-categories";

export default function AdminProductsPage() {
  const [products, setProducts] = React.useState<DemoProduct[]>([]);
  const [dbCategoryNames, setDbCategoryNames] = React.useState<string[]>([]);
  const [dbBrandNames, setDbBrandNames] = React.useState<string[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [editingProduct, setEditingProduct] = React.useState<DemoProduct | null>(null);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [notification, setNotification] = React.useState<string | null>(null);
  const [pageError, setPageError] = React.useState<string | null>(null);
  const [modalError, setModalError] = React.useState<string | null>(null);

  // Form State
  const [title, setTitle] = React.useState("");
  const [brandName, setBrandName] = React.useState("");
  const [customBrandMode, setCustomBrandMode] = React.useState(false);
  const [categoryName, setCategoryName] = React.useState("");
  const [customCategoryMode, setCustomCategoryMode] = React.useState(false);
  const [sku, setSku] = React.useState("");
  const [priceAED, setPriceAED] = React.useState<string>("1999");
  const [salePriceAED, setSalePriceAED] = React.useState<string>("");
  const [stock, setStock] = React.useState<string>("20");
  const [warrantyMonths, setWarrantyMonths] = React.useState<string>("12");
  const [shortDescription, setShortDescription] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isFeatured, setIsFeatured] = React.useState(false);
  const [isDeal, setIsDeal] = React.useState(false);
  const [imageUrl, setImageUrl] = React.useState("");
  const [isUploadingImage, setIsUploadingImage] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadProducts = React.useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [data, taxonomy] = await Promise.all([
        getAdminProductsAction(),
        getAdminCategoriesDataAction(),
      ]);
      setProducts(data);
      setDbCategoryNames(taxonomy.categories.map((c) => c.name));
      setDbBrandNames(taxonomy.brands.map((b) => b.name));
    } catch (err: any) {
      setPageError(err?.message || "Failed to load products from Supabase.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const filtered = products.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.brand_name.toLowerCase().includes(search.toLowerCase()) ||
      p.category_name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      categoryFilter === "all" ||
      p.category_name.toLowerCase() === categoryFilter.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadProductImageAction(formData);

      if (res.success && res.url) {
        setImageUrl(res.url);
        showToast("Image uploaded to Supabase Storage!");
      } else {
        setUploadError(res.error || "Failed to upload image.");
      }
    } catch (err: any) {
      setUploadError(err?.message || "Upload failed. Please check network connection.");
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const refreshSupabaseTaxonomies = React.useCallback(async () => {
    setTaxonomyLoading(true);
    try {
      const taxonomy = await getAdminCategoriesDataAction();
      const cats = taxonomy.categories.map((c) => c.name);
      const brands = taxonomy.brands.map((b) => b.name);
      setDbCategoryNames(cats);
      setDbBrandNames(brands);
      return { cats, brands };
    } finally {
      setTaxonomyLoading(false);
    }
  }, []);

  const openCreateModal = async () => {
    setEditingProduct(null);
    setTitle("");
    setSku(`${BRAND.skuPrefix}-${Date.now().toString().slice(-6)}`);
    setPriceAED("1999");
    setSalePriceAED("");
    setStock("20");
    setWarrantyMonths("12");
    setShortDescription("Quality-tested device ready for fast UAE dispatch.");
    setDescription("Diagnostic checked pre-owned hardware / gaming gear with store warranty and fast Dubai delivery.");
    setIsFeatured(false);
    setIsDeal(false);
    setImageUrl("");
    setUploadError(null);
    setModalError(null);
    setShowUrlInput(false);
    setBrandName(dbBrandNames[0] || "");
    setCustomBrandMode(dbBrandNames.length === 0);
    setCategoryName(dbCategoryNames[0] || "");
    setCustomCategoryMode(dbCategoryNames.length === 0);
    setIsModalOpen(true);

    // Fetch freshest categories & brands directly from Supabase
    try {
      const { cats, brands } = await refreshSupabaseTaxonomies();
      setBrandName((prev) => prev || brands[0] || "");
      if (brands.length === 0) setCustomBrandMode(true);
      setCategoryName((prev) => prev || cats[0] || "");
      if (cats.length === 0) setCustomCategoryMode(true);
    } catch {
      // Keep cached Supabase lists if transient error
    }
  };

  const openEditModal = async (product: DemoProduct) => {
    setEditingProduct(product);
    setTitle(product.title);
    const initialBrand =
      product.brand_name && product.brand_name !== "Generic"
        ? product.brand_name
        : dbBrandNames[0] || "";
    const initialCat =
      product.category_name && product.category_name !== "General"
        ? product.category_name
        : dbCategoryNames[0] || "";

    setBrandName(initialBrand);
    setCustomBrandMode(dbBrandNames.length === 0 && !initialBrand);
    setCategoryName(initialCat);
    setCustomCategoryMode(dbCategoryNames.length === 0 && !initialCat);
    setSku(product.sku);
    setPriceAED(String(product.base_price_fils / 100));
    setSalePriceAED(
      product.sale_price_fils ? String(product.sale_price_fils / 100) : ""
    );
    setStock(String(product.stock_quantity));
    setWarrantyMonths(String(product.warranty_months || 12));
    setShortDescription(product.short_description || "");
    setDescription(product.description || "");
    setIsFeatured(Boolean(product.is_featured));
    setIsDeal(Boolean(product.is_deal));
    setImageUrl(product.images[0]?.url || "");
    setUploadError(null);
    setModalError(null);
    setShowUrlInput(false);
    setIsModalOpen(true);

    try {
      const { cats, brands } = await refreshSupabaseTaxonomies();
      if (!initialBrand) {
        setBrandName(brands[0] || "");
        setCustomBrandMode(brands.length === 0);
      }
      if (!initialCat) {
        setCategoryName(cats[0] || "");
        setCustomCategoryMode(cats.length === 0);
      }
    } catch {
      // Keep existing values if refresh fails
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);

    try {
      const parsedPrice = Number(priceAED);
      const parsedSalePrice = salePriceAED.trim() ? Number(salePriceAED) : undefined;
      const parsedStock = Number(stock);
      const parsedWarranty = Number(warrantyMonths);

      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        throw new Error("Please enter a valid non-negative price in AED.");
      }
      if (
        parsedSalePrice !== undefined &&
        (!Number.isFinite(parsedSalePrice) ||
          parsedSalePrice <= 0 ||
          parsedSalePrice >= parsedPrice)
      ) {
        throw new Error("Sale price must be greater than 0 and lower than base price.");
      }
      if (!Number.isFinite(parsedStock) || parsedStock < 0) {
        throw new Error("Stock quantity cannot be negative.");
      }

      const finalImage =
        imageUrl.trim() ||
        "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1000&q=80";

      const slugBase = title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      const productToSave: DemoProduct = editingProduct
        ? {
            ...editingProduct,
            title: title.trim(),
            brand_name: brandName,
            brand_slug: brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            category_name: categoryName,
            category_slug: categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            sku: sku.trim(),
            base_price_fils: aedToFils(parsedPrice),
            sale_price_fils:
              parsedSalePrice !== undefined ? aedToFils(parsedSalePrice) : null,
            stock_quantity: Math.round(parsedStock),
            warranty_months: Number.isFinite(parsedWarranty) ? Math.round(parsedWarranty) : 12,
            short_description: shortDescription.trim(),
            description: description.trim(),
            is_featured: isFeatured,
            is_deal: isDeal,
            images: [{ url: finalImage, alt: title.trim(), is_primary: true }],
          }
        : {
            id: "new",
            category_id: "",
            category_name: categoryName,
            category_slug: categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            brand_id: "",
            brand_name: brandName,
            brand_slug: brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            title: title.trim(),
            slug: slugBase || `product-${Date.now()}`,
            short_description: shortDescription.trim(),
            description: description.trim(),
            sku: sku.trim(),
            base_price_fils: aedToFils(parsedPrice),
            sale_price_fils:
              parsedSalePrice !== undefined ? aedToFils(parsedSalePrice) : null,
            stock_quantity: Math.round(parsedStock),
            rating: 5.0,
            reviews_count: 0,
            is_featured: isFeatured,
            is_deal: isDeal,
            warranty_months: Number.isFinite(parsedWarranty) ? Math.round(parsedWarranty) : 12,
            warranty_type: "Official UAE Distributor Warranty",
            images: [{ url: finalImage, alt: title.trim(), is_primary: true }],
            variants: [],
            specs: { Warranty: "Store Inspection Warranty" },
          };

      const updated = await saveProductAction(productToSave);
      setProducts(updated);
      await refreshSupabaseTaxonomies().catch(() => {});
      setIsModalOpen(false);
      showToast(
        editingProduct
          ? "Product updated in Supabase!"
          : "Product created in Supabase!"
      );
    } catch (err: any) {
      setModalError(err?.message || "Failed to save product to Supabase.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string, productTitle: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${productTitle}"? It will be permanently removed from Supabase and the public store.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    setPageError(null);
    try {
      const updated = await deleteProductAction(id);
      setProducts(updated);
      showToast(`"${productTitle}" deleted from Supabase.`);
    } catch (err: any) {
      setPageError(err?.message || "Failed to delete product from Supabase.");
    } finally {
      setDeletingId(null);
    }
  };

  const brandOptions = React.useMemo(() => {
    const set = new Set<string>(dbBrandNames);
    if (editingProduct?.brand_name && editingProduct.brand_name !== "Generic") {
      set.add(editingProduct.brand_name);
    }
    return Array.from(set);
  }, [dbBrandNames, editingProduct]);

  const categoryOptions = React.useMemo(() => {
    const set = new Set<string>(dbCategoryNames);
    if (editingProduct?.category_name && editingProduct.category_name !== "General") {
      set.add(editingProduct.category_name);
    }
    return Array.from(set);
  }, [dbCategoryNames, editingProduct]);

  const filterCategoryOptions = React.useMemo(() => {
    const set = new Set<string>([...dbCategoryNames, ...products.map((p) => p.category_name)]);
    return Array.from(set).filter(Boolean);
  }, [dbCategoryNames, products]);

  const exportCSV = () => {
    const headers = "ID,Title,SKU,Brand,Category,Price_AED,Stock\n";
    const rows = products
      .map(
        (p) =>
          `"${p.id}","${p.title.replace(/"/g, '""')}","${p.sku}","${p.brand_name}","${p.category_name}",${
            p.base_price_fils / 100
          },${p.stock_quantity}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mkn_electronics_inventory_${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-cyan-500 text-black font-semibold text-xs shadow-2xl animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notification}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-black text-foreground">
            Product Inventory ({products.length})
          </h1>
          <p className="text-xs text-muted-foreground">
            Live Supabase database catalog. Added, updated, or deleted items reflect immediately across the entire store.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadProducts}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border/80 text-xs font-semibold hover:bg-muted disabled:opacity-50"
            title="Refresh from Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border/80 text-xs font-semibold hover:bg-muted"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 text-black text-xs font-bold hover:bg-cyan-400 shadow-md shadow-cyan-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{pageError}</span>
          </div>
          <button
            onClick={() => setPageError(null)}
            className="text-rose-300 hover:text-white"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-card border border-border/80 p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by title, brand, category, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-muted/40 border border-border/70 text-xs focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-muted/40 border border-border/70 text-xs focus:outline-none focus:border-cyan-500"
        >
          <option value="all">All Categories ({products.length})</option>
          {filterCategoryOptions.map((c) => {
            const cnt = products.filter(
              (p) => p.category_name.toLowerCase() === c.toLowerCase()
            ).length;
            return (
              <option key={c} value={c}>
                {c} ({cnt})
              </option>
            );
          })}
        </select>
      </div>

      {/* Products Table */}
      <div className="rounded-2xl border border-border/80 bg-card overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Loading live Supabase inventory...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">
              {products.length === 0
                ? "No products in Supabase yet."
                : "No products match your search."}
            </p>
            <p className="text-xs text-muted-foreground">
              {products.length === 0
                ? 'Click "Add Product" to create your first live catalog item in Supabase.'
                : "Try clearing or adjusting your search query."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border/50 text-muted-foreground bg-muted/30">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Brand / Category</th>
                  <th className="py-3 px-4">Price (AED)</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-medium">
                {filtered.map((product) => (
                  <tr key={product.id} className="hover:bg-muted/20">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 rounded-lg bg-muted/40 p-1 flex-shrink-0">
                          <Image
                            src={product.images[0]?.url || "/placeholder.png"}
                            alt={product.title}
                            fill
                            className="object-contain"
                            sizes="40px"
                          />
                        </div>
                        <div>
                          <span className="font-semibold text-foreground line-clamp-1 block max-w-xs">
                            {product.title}
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <span>{product.warranty_months}M Warranty</span>
                            {product.is_featured && (
                              <span className="px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-400 font-semibold">
                                Featured
                              </span>
                            )}
                            {product.is_deal && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-400 font-semibold">
                                Deal
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-muted-foreground">{product.sku}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-foreground block">{product.brand_name}</span>
                      <span className="text-[11px] text-muted-foreground">{product.category_name}</span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-foreground">
                      <span>{formatAED(product.sale_price_fils || product.base_price_fils)}</span>
                      {product.sale_price_fils && (
                        <span className="block text-[10px] text-muted-foreground line-through font-normal">
                          {formatAED(product.base_price_fils)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                          product.stock_quantity <= 0
                            ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                            : product.stock_quantity <= 5
                            ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {product.stock_quantity <= 0
                          ? "Out of Stock (0)"
                          : `${product.stock_quantity} in stock`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditModal(product)}
                          disabled={deletingId === product.id}
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-cyan-400 disabled:opacity-40"
                          aria-label="Edit product"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(product.id, product.title)}
                          disabled={deletingId === product.id}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive disabled:opacity-40"
                          aria-label="Delete product"
                        >
                          {deletingId === product.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-card border border-border/80 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <h2 className="font-heading font-bold text-base text-foreground">
                {editingProduct ? "Edit Supabase Product" : "Create New Product (Supabase)"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold block mb-1">Product Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apple iPad Pro 13-inch M4"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold flex items-center gap-1.5">
                      <span>Brand (Supabase) *</span>
                      {taxonomyLoading && <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />}
                    </label>
                    {brandOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomBrandMode(!customBrandMode);
                          if (!customBrandMode) setBrandName("");
                          else setBrandName(brandOptions[0] || "");
                        }}
                        className="text-[11px] text-cyan-400 hover:underline"
                      >
                        {customBrandMode ? "Select from DB" : "+ New brand"}
                      </button>
                    )}
                  </div>
                  {customBrandMode || brandOptions.length === 0 ? (
                    <div className="space-y-1">
                      <input
                        type="text"
                        required
                        placeholder="Enter brand name (saved to Supabase)"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                      />
                      {brandOptions.length === 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          No brands in Supabase yet. Type one here or manage in{" "}
                          <Link href="/admin/categories" className="text-cyan-400 underline">
                            Categories &amp; Brands
                          </Link>.
                        </p>
                      )}
                    </div>
                  ) : (
                    <select
                      required
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                    >
                      <option value="" disabled>
                        Select brand from Supabase...
                      </option>
                      {brandOptions.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold flex items-center gap-1.5">
                      <span>Category (Supabase) *</span>
                      {taxonomyLoading && <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />}
                    </label>
                    {categoryOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomCategoryMode(!customCategoryMode);
                          if (!customCategoryMode) setCategoryName("");
                          else setCategoryName(categoryOptions[0] || "");
                        }}
                        className="text-[11px] text-cyan-400 hover:underline"
                      >
                        {customCategoryMode ? "Select from DB" : "+ New category"}
                      </button>
                    )}
                  </div>
                  {customCategoryMode || categoryOptions.length === 0 ? (
                    <div className="space-y-1">
                      <input
                        type="text"
                        required
                        placeholder="Enter category name (saved to Supabase)"
                        value={categoryName}
                        onChange={(e) => setCategoryName(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                      />
                      {categoryOptions.length === 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          No categories in Supabase yet. Type one here or manage in{" "}
                          <Link href="/admin/categories" className="text-cyan-400 underline">
                            Categories &amp; Brands
                          </Link>.
                        </p>
                      )}
                    </div>
                  ) : (
                    <select
                      required
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                    >
                      <option value="" disabled>
                        Select category from Supabase...
                      </option>
                      {categoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-semibold block mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Price (AED) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={priceAED}
                    onChange={(e) => setPriceAED(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Sale (AED)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Optional"
                    value={salePriceAED}
                    onChange={(e) => setSalePriceAED(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Stock Qty *</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="font-semibold block mb-1">Warranty (Months)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span className="font-semibold text-foreground">Featured Product</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDeal}
                    onChange={(e) => setIsDeal(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span className="font-semibold text-foreground">Hot Deal</span>
                </label>
              </div>

              <div>
                <label className="font-semibold block mb-1">Short Description</label>
                <input
                  type="text"
                  placeholder="Brief 1-line summary shown in product cards"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Full Description</label>
                <textarea
                  rows={3}
                  placeholder="Detailed condition grade, battery health, specs, and included accessories"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs resize-y"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold block text-xs text-foreground">
                    Product Image (Supabase Storage) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(!showUrlInput)}
                    className="text-[11px] text-cyan-400 hover:underline"
                  >
                    {showUrlInput ? "Hide Direct URL" : "Enter URL manually"}
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {/* Upload Drag/Click Zone */}
                <div
                  onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                    isUploadingImage
                      ? "border-cyan-500 bg-cyan-500/5 cursor-wait"
                      : "border-border/80 hover:border-cyan-500 hover:bg-muted/30"
                  }`}
                >
                  {isUploadingImage ? (
                    <div className="py-3 flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                      <span className="text-xs font-semibold text-foreground">
                        Uploading image to Supabase Storage CDN...
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Optimizing and storing in 'products' bucket
                      </span>
                    </div>
                  ) : (
                    <div className="py-2 flex flex-col items-center justify-center gap-1.5">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-foreground block">
                          Click to upload product image
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Direct to Supabase Storage • PNG, JPG, WEBP, AVIF (Max 10MB)
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {uploadError && (
                  <p className="text-[11px] text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{uploadError}</span>
                  </p>
                )}

                {/* Image Preview & Details */}
                {imageUrl && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/30 border border-border/80">
                    <div className="relative w-12 h-12 rounded-lg bg-background p-1 flex-shrink-0 overflow-hidden border border-border/60">
                      <Image
                        src={imageUrl}
                        alt="Product preview"
                        fill
                        className="object-contain"
                        sizes="48px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[11px] font-semibold text-foreground block truncate">
                        {imageUrl.includes("supabase.co")
                          ? "Supabase Cloud Storage"
                          : "External Hosted Image"}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono block truncate">
                        {imageUrl}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-card border border-border/70 hover:bg-muted text-[11px] font-semibold text-foreground"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageUrl("")}
                        className="p-1 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-400"
                        title="Remove image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Optional Direct URL input */}
                {showUrlInput && (
                  <div className="pt-1 animate-in fade-in">
                    <label className="text-[11px] text-muted-foreground block mb-1">
                      Direct Image URL (External CDN or Unsplash)
                    </label>
                    <input
                      type="url"
                      placeholder="https://images.unsplash.com/... or https://..."
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full p-2 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border/70 hover:bg-muted font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-cyan-500 text-black font-bold text-xs hover:bg-cyan-400 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProduct ? "Update Product" : "Save to Live Store"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
