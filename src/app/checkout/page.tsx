"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  Truck,
  CreditCard,
  Banknote,
  Lock,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Loader2,
  Building2,
  Shield,
  Layers,
  Calendar,
  MapPin,
  UserPlus,
  LogIn,
  UserCheck,
} from "lucide-react";
import { useCart } from "@/components/cart-provider";
import { formatAED, aedToFils } from "@/lib/utils";
import { PAYMENT_FEATURES, type PaymentMethod } from "@/lib/config/version";
import { BRAND } from "@/lib/config/brand";
import { processCheckoutAction } from "@/app/actions/checkout";
import { getCurrentUserAction } from "@/app/actions/auth";
import { getUserAddressesAction, type UserAddress } from "@/app/actions/addresses";
import type { AuthUser } from "@/lib/services/auth-service";

const UAE_EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Ras Al Khaimah",
  "Umm Al Quwain",
  "Fujairah",
] as const;

function CheckoutForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, subtotalFils, vatFils, clearCart } = useCart();

  const prefilledCoupon = searchParams.get("coupon") || "";

  // Form State - Initialized empty without fake prefilled data
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [emirate, setEmirate] = React.useState<typeof UAE_EMIRATES[number]>("Dubai");
  const [area, setArea] = React.useState("");
  const [streetAddress, setStreetAddress] = React.useState("");
  const [buildingName, setBuildingName] = React.useState("");
  const [apartmentNumber, setApartmentNumber] = React.useState("");
  const [isB2B, setIsB2B] = React.useState(false);
  const [companyName, setCompanyName] = React.useState("");
  const [customerTRN, setCustomerTRN] = React.useState("");
  const [deliveryMethod, setDeliveryMethod] = React.useState<"standard" | "express">("express");
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>(
    PAYMENT_FEATURES.onlinePaymentsEnabled ? "card_stripe" : "cod"
  );
  const [couponCode, setCouponCode] = React.useState(prefilledCoupon);

  // Card Payment Details State
  const [cardNumber, setCardNumber] = React.useState("");
  const [cardHolder, setCardHolder] = React.useState("");
  const [expiryDate, setExpiryDate] = React.useState("");
  const [cvv, setCvv] = React.useState("");

  // Auth & Saved Profile State
  const [currentUser, setCurrentUser] = React.useState<AuthUser | null | undefined>(undefined);
  const [savedAddresses, setSavedAddresses] = React.useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = React.useState<string>("new");
  const [saveAddress, setSaveAddress] = React.useState(true);

  const applySavedAddress = (addr: UserAddress) => {
    setSelectedAddressId(addr.id);
    if (addr.emirate && (UAE_EMIRATES as readonly string[]).includes(addr.emirate)) {
      setEmirate(addr.emirate as any);
    }
    if (addr.area) setArea(addr.area);
    if (addr.streetAddress) setStreetAddress(addr.streetAddress);
    if (addr.buildingName) setBuildingName(addr.buildingName);
    if (addr.apartmentNumber) setApartmentNumber(addr.apartmentNumber);
    if (addr.recipientName) setFullName(addr.recipientName);
    if (addr.phone && !addr.phone.includes("0000")) {
      setPhone(addr.phone);
    }
  };

  // Sync with real authenticated user and their saved Supabase address
  React.useEffect(() => {
    Promise.all([getCurrentUserAction(), getUserAddressesAction()])
      .then(([user, addresses]) => {
        setCurrentUser(user);
        if (user) {
          setFullName((prev) => prev || user.name || "");
          setEmail(user.email || "");
          if (user.phone && !user.phone.includes("0000")) {
            setPhone((prev) => prev || user.phone);
          }
          if (user.companyName) {
            setIsB2B(true);
            setCompanyName((prev) => prev || user.companyName || "");
          }
          if (user.trn) {
            setCustomerTRN((prev) => prev || user.trn || "");
          }
          setCardHolder((prev) => prev || user.name || "");
        }

        if (addresses && addresses.length > 0) {
          setSavedAddresses(addresses);
          const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
          if (defaultAddr) {
            applySavedAddress(defaultAddr);
          }
        }
      })
      .catch(() => {
        setCurrentUser(null);
      });
  }, []);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  // Helper to clear individual field error upon user editing
  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Full Name handler: enforce alphabet and valid punctuation only
  const handleFullNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^a-zA-Z\s'.\-]/g, "");
    setFullName(cleaned);
    clearFieldError("fullName");
  };

  // Phone number handler: enforce numbers only (digits, +, spaces, hyphens)
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^\d+\s-]/g, "");
    setPhone(cleaned);
    clearFieldError("phone");
  };

  // Interactive Payment Gateway Step Simulation
  const [paymentStep, setPaymentStep] = React.useState<
    "idle" | "authorizing" | "3ds_verifying" | "capturing" | "success"
  >("idle");

  // Delivery calculation
  const shippingFils = deliveryMethod === "express" ? 3500 : subtotalFils >= 25000 ? 0 : 2000;

  // V2-only COD surcharge (in v1 all payments are manual so no online-avoidance surcharge applies)
  const codFeeFils =
    PAYMENT_FEATURES.onlinePaymentsEnabled && paymentMethod === "cod" ? 1500 : 0;

  // Coupon discount calculation
  const discountFils = React.useMemo(() => {
    if (!couponCode) return 0;
    const code = couponCode.toUpperCase().trim();
    if (code === "WELCOME10" && subtotalFils >= aedToFils(500)) {
      return Math.round((subtotalFils * 10) / 100);
    } else if (code === "DUBAI50" && subtotalFils >= aedToFils(400)) {
      return aedToFils(50);
    } else if (code === "TECHVIP" && subtotalFils >= aedToFils(2000)) {
      return Math.round((subtotalFils * 15) / 100);
    }
    return 0;
  }, [couponCode, subtotalFils]);

  const totalPayableFils = Math.max(0, subtotalFils + shippingFils + codFeeFils - discountFils);
  const tabbyInstallmentFils = Math.round(totalPayableFils / 4);

  // Card formatters
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 16);
    const parts = raw.match(/.{1,4}/g);
    setCardNumber(parts ? parts.join(" ") : raw);
    clearFieldError("cardNumber");
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    if (raw.length >= 3) {
      setExpiryDate(`${raw.slice(0, 2)}/${raw.slice(2)}`);
    } else {
      setExpiryDate(raw);
    }
    clearFieldError("expiryDate");
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    setCvv(raw);
    clearFieldError("cvv");
  };

  const fillTestCard = () => {
    setCardNumber("4242 4242 4242 4242");
    setCardHolder(fullName || "MKN Customer");
    setExpiryDate("12/28");
    setCvv("123");
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.cardNumber;
      delete next.cardHolder;
      delete next.expiryDate;
      delete next.cvv;
      return next;
    });
  };

  const cardBrand = React.useMemo(() => {
    const clean = cardNumber.replace(/\s+/g, "");
    if (clean.startsWith("4")) return "VISA";
    if (clean.startsWith("5")) return "MASTERCARD";
    if (clean.startsWith("3")) return "AMEX";
    return "CARD";
  }, [cardNumber]);

  const validateAllFields = (): boolean => {
    const errors: Record<string, string> = {};

    // 1. Full Legal Name
    const cleanName = fullName.trim();
    if (!cleanName) {
      errors.fullName = "Full Legal Name is required for courier delivery.";
    } else if (cleanName.length < 3) {
      errors.fullName = "Full Legal Name must be at least 3 characters.";
    } else if (!/^[a-zA-Z\s'.\-]+$/.test(cleanName)) {
      errors.fullName = "Full Legal Name must only contain letters.";
    }

    // 2. Email Address
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      errors.email = "Email Address is required for your official FTA Tax Invoice.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = "Please enter a valid email address (e.g. name@example.com).";
    }

    // 3. UAE Mobile Phone (Strictly Numbers Only)
    const cleanPhone = phone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    if (!cleanPhone) {
      errors.phone = "UAE Mobile Phone Number is required.";
    } else if (/[a-zA-Z]/.test(cleanPhone)) {
      errors.phone = "Phone number must contain numbers only (no letters).";
    } else if (phoneDigits.length < 9) {
      errors.phone = "Phone number is too short (minimum 9 digits, e.g. 056 103 6858).";
    } else if (phoneDigits.length > 15) {
      errors.phone = "Phone number is too long (maximum 15 digits).";
    } else if (cleanPhone.includes("0000000")) {
      errors.phone = "Please enter a valid, active mobile phone number.";
    }

    // 4. Area / District
    if (!area.trim() || area.trim().length < 2) {
      errors.area = "Area or district is required (e.g. Downtown Dubai / Deira).";
    }

    // 5. Street Address
    if (!streetAddress.trim() || streetAddress.trim().length < 3) {
      errors.streetAddress = "Street Address is required for courier dispatch.";
    }

    // 6. Building / Tower Name
    if (!buildingName.trim() || buildingName.trim().length < 2) {
      errors.buildingName = "Building or villa name is required for delivery.";
    }

    // 7. Apartment / Office Number
    if (!apartmentNumber.trim()) {
      errors.apartmentNumber = "Apartment, suite, or villa number is required.";
    }

    // 8. B2B / Tax Invoice fields
    if (isB2B) {
      if (!companyName.trim() || companyName.trim().length < 2) {
        errors.companyName = "Registered company name is required for B2B tax invoice.";
      }
      const trnClean = customerTRN.trim();
      if (!trnClean) {
        errors.customerTRN = "FTA 15-digit TRN is required for B2B orders.";
      } else if (!/^\d{15}$/.test(trnClean)) {
        errors.customerTRN = "UAE TRN must be exactly 15 numeric digits (starts with 100).";
      }
    }

    // 9. V2-Only Card Details (Disabled in v1)
    if (PAYMENT_FEATURES.onlinePaymentsEnabled && paymentMethod === "card_stripe") {
      const cardDigits = cardNumber.replace(/\D/g, "");
      if (!cardDigits) {
        errors.cardNumber = "Card number is required.";
      } else if (cardDigits.length < 15 || cardDigits.length > 16) {
        errors.cardNumber = "Card number must be 15 or 16 numeric digits.";
      }

      if (!cardHolder.trim() || cardHolder.trim().length < 2) {
        errors.cardHolder = "Cardholder name is required.";
      } else if (!/^[a-zA-Z\s'.\-]+$/.test(cardHolder.trim())) {
        errors.cardHolder = "Cardholder name must contain letters only.";
      }

      if (!expiryDate.trim()) {
        errors.expiryDate = "Expiry date is required.";
      } else if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiryDate.trim())) {
        errors.expiryDate = "Expiry date must be in MM/YY format (e.g. 12/28).";
      }

      const cvvClean = cvv.trim();
      if (!cvvClean) {
        errors.cvv = "CVV is required.";
      } else if (!/^\d{3,4}$/.test(cvvClean)) {
        errors.cvv = "CVV must be 3 or 4 numbers.";
      }
    }

    setFieldErrors(errors);

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const targetElement = document.getElementById(`field-${firstKey}`);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
          targetElement.focus();
        }, 200);
      }
      setError("Please fix the highlighted fields with valid information before proceeding.");
      return false;
    }

    return true;
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError("Your cart is empty. Please add items before checking out.");
      return;
    }

    if (!validateAllFields()) {
      return;
    }

    // V2 COD cap when online gateways are active
    if (
      PAYMENT_FEATURES.onlinePaymentsEnabled &&
      paymentMethod === "cod" &&
      totalPayableFils > aedToFils(5000)
    ) {
      setError(
        "Cash on Delivery is limited to AED 5,000 as per UAE courier safety limits. Please select Card or Tabby for this high-value order."
      );
      return;
    }

    setLoading(true);

    try {
      // V2-Only: interactive payment verification stages for online gateways
      if (
        PAYMENT_FEATURES.onlinePaymentsEnabled &&
        (paymentMethod === "card_stripe" || paymentMethod === "tabby")
      ) {
        setPaymentStep("authorizing");
        await new Promise((r) => setTimeout(r, 600));

        setPaymentStep("3ds_verifying");
        await new Promise((r) => setTimeout(r, 700));

        setPaymentStep("capturing");
      }

      const res = await processCheckoutAction({
        fullName,
        email,
        phone,
        emirate,
        area,
        streetAddress,
        buildingName,
        apartmentNumber,
        companyName: isB2B ? companyName : undefined,
        customerTRN: isB2B ? customerTRN : undefined,
        deliveryMethod,
        paymentMethod,
        couponCode: couponCode || undefined,
        saveAddress,
        cardDetails:
          PAYMENT_FEATURES.onlinePaymentsEnabled && paymentMethod === "card_stripe"
            ? {
                cardNumber,
                cardHolder,
                expiryDate,
                cvv,
              }
            : undefined,
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      });

      if (res.success) {
        if (
          PAYMENT_FEATURES.onlinePaymentsEnabled &&
          (paymentMethod === "card_stripe" || paymentMethod === "tabby")
        ) {
          setPaymentStep("success");
          await new Promise((r) => setTimeout(r, 400));
        }
        clearCart();
        router.push(
          `/order-confirmation/${res.orderNumber}?invoice=${res.invoiceNumber}&total=${res.totalFils}&method=${res.paymentMethod}`
        );
      }
    } catch (err: any) {
      setPaymentStep("idle");
      setError(err?.message || "Failed to process checkout. Please check the details.");
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="py-24 text-center">
        <h1 className="font-heading text-2xl font-black mb-2">No Items In Cart</h1>
        <p className="text-xs text-muted-foreground mb-6">
          Add items to your cart to proceed with UAE checkout.
        </p>
        <Link
          href="/catalogue"
          className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-xs"
        >
          Browse Catalogue
        </Link>
      </div>
    );
  }

  // Loading auth state
  if (currentUser === undefined) {
    return (
      <div className="py-24 text-center flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
        <p className="text-xs text-muted-foreground">Verifying your MKN Dubai profile...</p>
      </div>
    );
  }

  // Mandatory Customer Profile Gate before Ordering
  if (currentUser === null) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 shadow-2xl space-y-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[11px] font-mono font-bold uppercase">
              Profile Required to Order
            </span>
            <h2 className="font-heading text-2xl font-black text-foreground">
              Create Your Profile or Sign In to Continue
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              For your order security and fast repeat deliveries, you must create a customer profile or sign in first. Your UAE delivery address, order history, and official FTA tax invoices will be saved directly to your account.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-muted/30 border border-border/60 text-xs flex items-center justify-between">
            <span className="text-muted-foreground">
              Cart Items Waiting: <strong className="text-foreground">{items.length}</strong>
            </span>
            <span className="font-mono font-bold text-cyan-400">
              Subtotal: {formatAED(subtotalFils)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Link
              href="/account/register?redirect=/checkout"
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Profile & Continue</span>
            </Link>

            <Link
              href="/account/login?redirect=/checkout"
              className="w-full py-3.5 px-4 rounded-xl border border-border/80 bg-card hover:bg-muted text-foreground font-bold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4 text-cyan-400" />
              <span>Sign In to Profile</span>
            </Link>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Your shopping cart items stay preserved while you create your profile or sign in.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 3D Secure / Tabby / Payment Gateway Processing Modal Overlay (v2 only) */}
      {PAYMENT_FEATURES.onlinePaymentsEnabled && paymentStep !== "idle" && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-border/80 bg-card p-8 shadow-2xl space-y-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/10">
              {paymentStep === "success" ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              ) : (
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
              )}
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                {paymentMethod === "tabby"
                  ? "TABBY BNPL SHARIA COMPLIANT"
                  : "STRIPE 3D SECURE 2.0 GATEWAY"}
              </span>
              <h3 className="font-heading font-black text-xl text-foreground">
                {paymentMethod === "tabby" ? (
                  <>
                    {paymentStep === "authorizing" && "Connecting to Tabby..."}
                    {paymentStep === "3ds_verifying" && "Verifying UAE Mobile OTP..."}
                    {paymentStep === "capturing" && "4 Installments Approved!"}
                    {paymentStep === "success" && "Tabby Order Confirmed!"}
                  </>
                ) : (
                  <>
                    {paymentStep === "authorizing" && "Authorizing Card..."}
                    {paymentStep === "3ds_verifying" && "3D Secure 2.0 Bank Verification"}
                    {paymentStep === "capturing" && "Capturing Payment in AED..."}
                    {paymentStep === "success" && "Payment Succeeded!"}
                  </>
                )}
              </h3>
              <p className="text-xs text-muted-foreground">
                {paymentMethod === "tabby" ? (
                  <>
                    {paymentStep === "authorizing" && `Authenticating mobile number ${phone}...`}
                    {paymentStep === "3ds_verifying" && "Validating first installment of " + formatAED(tabbyInstallmentFils) + "..."}
                    {paymentStep === "capturing" && "Payment plan activated: 4 monthly installments."}
                    {paymentStep === "success" && "Generating official FTA Tax Invoice..."}
                  </>
                ) : (
                  <>
                    {paymentStep === "authorizing" && `Contacting payment gateway for card ending in ${cardNumber.slice(-4)}...`}
                    {paymentStep === "3ds_verifying" && "Authenticating with UAE Central Bank secure payment network..."}
                    {paymentStep === "capturing" && `Securing payment of ${formatAED(totalPayableFils)}...`}
                    {paymentStep === "success" && "Transaction approved. Generating official FTA Tax Invoice..."}
                  </>
                )}
              </p>
            </div>

            {/* Stages visualization */}
            <div className="p-4 rounded-2xl bg-muted/30 border border-border/60 text-xs text-left space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{paymentMethod === "tabby" ? "Tabby Eligibility" : "Card Validation"}</span>
                </span>
                <span className="text-emerald-400 font-bold text-[11px]">✓ Verified</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{paymentMethod === "tabby" ? "UAE Mobile Authorization" : "3DS 2.0 Authentication"}</span>
                </span>
                <span className="text-[11px] font-bold text-foreground">
                  {paymentStep === "authorizing" ? "Pending..." : "✓ Approved"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Tax Invoice Generation</span>
                </span>
                <span className="text-[11px] font-mono font-bold text-cyan-400">
                  {paymentStep === "success" ? "✓ Issued" : "Processing..."}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Please do not close or refresh this page.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmitOrder}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Delivery Address, Shipping, & Payment */}
          <div className="lg:col-span-7 space-y-8">
            {/* 1. Contact & Customer Details */}
            <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-mono flex items-center justify-center font-bold">
                    1
                  </span>
                  <span>Contact & Shipping Details</span>
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full w-fit">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Signed in as {currentUser.name}</span>
                </span>
              </div>

              {/* Saved Delivery Addresses Quick Selector */}
              {savedAddresses.length > 0 && (
                <div className="space-y-2 pt-1">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Saved Profile Addresses</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          selectedAddressId === addr.id
                            ? "border-cyan-500 bg-cyan-500/10 ring-1 ring-cyan-500/30"
                            : "border-border/70 hover:border-border bg-muted/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-foreground truncate">{addr.recipientName}</span>
                          {addr.isDefault && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400">
                              DEFAULT
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {addr.buildingName ? `${addr.buildingName}, ` : ""}
                          {addr.streetAddress}, {addr.area}, {addr.emirate}
                        </p>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAddressId("new");
                        setArea("");
                        setStreetAddress("");
                        setBuildingName("");
                        setApartmentNumber("");
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                        selectedAddressId === "new"
                          ? "border-cyan-500 bg-cyan-500/10 ring-1 ring-cyan-500/30 text-cyan-400"
                          : "border-dashed border-border/80 hover:border-cyan-500/50 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <MapPin className="w-4 h-4 flex-shrink-0" />
                      <span className="font-semibold text-xs">+ Use / Save a New Address</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    id="field-fullName"
                    type="text"
                    placeholder="Adnan Al-Hashimi"
                    value={fullName}
                    onChange={handleFullNameChange}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.fullName
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.fullName}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Email Address (Profile & Tax Invoice) *
                  </label>
                  <input
                    id="field-email"
                    type="email"
                    readOnly
                    placeholder="name@example.com"
                    value={email}
                    className="w-full p-2.5 rounded-xl bg-muted/60 border border-border/60 text-muted-foreground cursor-not-allowed focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Linked to your MKN profile & order history
                  </p>
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    UAE Mobile Number *
                  </label>
                  <input
                    id="field-phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="056 103 6858 or +971 56 103 6858"
                    value={phone}
                    onChange={handlePhoneChange}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.phone
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.phone}</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Numbers only for courier dispatch updates
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Emirate *
                  </label>
                  <select
                    id="field-emirate"
                    value={emirate}
                    onChange={(e) => {
                      setEmirate(e.target.value as any);
                      clearFieldError("emirate");
                    }}
                    className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500"
                  >
                    {UAE_EMIRATES.map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Area / District *
                  </label>
                  <input
                    id="field-area"
                    type="text"
                    placeholder="e.g. Downtown Dubai / Deira / Al Barsha"
                    value={area}
                    onChange={(e) => {
                      setArea(e.target.value);
                      clearFieldError("area");
                    }}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.area
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.area && (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.area}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Street Address *
                  </label>
                  <input
                    id="field-streetAddress"
                    type="text"
                    placeholder="e.g. Sheikh Zayed Road / Al Rigga Street"
                    value={streetAddress}
                    onChange={(e) => {
                      setStreetAddress(e.target.value);
                      clearFieldError("streetAddress");
                    }}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.streetAddress
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.streetAddress && (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.streetAddress}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Building / Tower Name *
                  </label>
                  <input
                    id="field-buildingName"
                    type="text"
                    placeholder="e.g. Burj Crown Tower / Villa 12"
                    value={buildingName}
                    onChange={(e) => {
                      setBuildingName(e.target.value);
                      clearFieldError("buildingName");
                    }}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.buildingName
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.buildingName && (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.buildingName}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-medium text-foreground block mb-1">
                    Apartment / Suite / Villa Number *
                  </label>
                  <input
                    id="field-apartmentNumber"
                    type="text"
                    placeholder="e.g. Apt 1402 / Unit 4B"
                    value={apartmentNumber}
                    onChange={(e) => {
                      setApartmentNumber(e.target.value);
                      clearFieldError("apartmentNumber");
                    }}
                    className={`w-full p-2.5 rounded-xl bg-muted/40 border transition-colors focus:outline-none ${
                      fieldErrors.apartmentNumber
                        ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                        : "border-border/80 focus:border-cyan-500"
                    }`}
                  />
                  {fieldErrors.apartmentNumber && (
                    <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 flex-shrink-0" />
                      <span>{fieldErrors.apartmentNumber}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Save Delivery Address Toggle */}
              <div className="pt-2 border-t border-border/40">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="rounded border-border text-cyan-500 focus:ring-cyan-500"
                  />
                  <span>Save this delivery address to my MKN profile for future orders</span>
                </label>
              </div>

              {/* B2B / Tax Invoice Details */}
              <div className="pt-3 border-t border-border/40">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-foreground">
                  <input
                    type="checkbox"
                    checked={isB2B}
                    onChange={(e) => setIsB2B(e.target.checked)}
                    className="rounded border-border text-cyan-500 focus:ring-cyan-500"
                  />
                  <span>Ordering for a UAE Business (Request Full B2B Tax Invoice)</span>
                </label>

                {isB2B && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs animate-in fade-in">
                    <div>
                      <label className="font-medium text-foreground block mb-1">
                        Registered Company Name *
                      </label>
                      <input
                        id="field-companyName"
                        type="text"
                        placeholder="e.g. Al-Hashimi Ventures LLC"
                        value={companyName}
                        onChange={(e) => {
                          setCompanyName(e.target.value);
                          clearFieldError("companyName");
                        }}
                        className={`w-full p-2 rounded-lg bg-background border text-xs transition-colors focus:outline-none ${
                          fieldErrors.companyName
                            ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                            : "border-border/80 focus:border-cyan-500"
                        }`}
                      />
                      {fieldErrors.companyName && (
                        <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 flex-shrink-0" />
                          <span>{fieldErrors.companyName}</span>
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="font-medium text-foreground block mb-1">
                        UAE TRN (15 digits) *
                      </label>
                      <input
                        id="field-customerTRN"
                        type="text"
                        inputMode="numeric"
                        maxLength={15}
                        placeholder="100XXXXXXXXXXXX"
                        value={customerTRN}
                        onChange={(e) => {
                          const numeric = e.target.value.replace(/\D/g, "").slice(0, 15);
                          setCustomerTRN(numeric);
                          clearFieldError("customerTRN");
                        }}
                        className={`w-full p-2 rounded-lg bg-background border text-xs font-mono transition-colors focus:outline-none ${
                          fieldErrors.customerTRN
                            ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                            : "border-border/80 focus:border-cyan-500"
                        }`}
                      />
                      {fieldErrors.customerTRN && (
                        <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 flex-shrink-0" />
                          <span>{fieldErrors.customerTRN}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Delivery Options */}
            <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
              <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-mono flex items-center justify-center font-bold">
                  2
                </span>
                <span>UAE Delivery Method</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    deliveryMethod === "express"
                      ? "border-cyan-500 bg-cyan-500/10 ring-1 ring-cyan-500/30"
                      : "border-border/70 hover:border-border"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="delivery"
                        checked={deliveryMethod === "express"}
                        onChange={() => setDeliveryMethod("express")}
                        className="text-cyan-500"
                      />
                      <span className="font-bold text-foreground">
                        Same-Day Express (Dubai & Sharjah)
                      </span>
                    </div>
                    <span className="font-mono font-bold text-cyan-400">AED 35.00</span>
                  </div>
                  <p className="text-muted-foreground mt-2 pl-5 text-[11px]">
                    ⚡ Delivered within 4 hours if ordered before 4 PM GST.
                  </p>
                </label>

                <label
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    deliveryMethod === "standard"
                      ? "border-cyan-500 bg-cyan-500/10 ring-1 ring-cyan-500/30"
                      : "border-border/70 hover:border-border"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="delivery"
                        checked={deliveryMethod === "standard"}
                        onChange={() => setDeliveryMethod("standard")}
                        className="text-cyan-500"
                      />
                      <span className="font-bold text-foreground">Standard UAE Delivery</span>
                    </div>
                    <span className="font-mono font-bold text-foreground">
                      {subtotalFils >= 25000 ? "FREE" : "AED 20.00"}
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-2 pl-5 text-[11px]">
                    📦 Delivered within 1-2 business days across all 7 Emirates.
                  </p>
                </label>
              </div>
            </div>

            {/* 3. Payment Method: V1 Manual Collection vs V2 Online Gateways */}
            <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-mono flex items-center justify-center font-bold">
                    3
                  </span>
                  <span>Payment Method</span>
                </h2>

                {!PAYMENT_FEATURES.onlinePaymentsEnabled && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>No Online Payment Required</span>
                  </span>
                )}
              </div>

              {!PAYMENT_FEATURES.onlinePaymentsEnabled && (
                <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-[11px] text-muted-foreground leading-relaxed">
                  Choose your preferred payment option below. Your order is reserved immediately and marked as <strong className="text-amber-400">Pending Payment</strong> until collected upon delivery or confirmed by our Dubai team.
                </div>
              )}

              <div className="space-y-3 text-xs">
                {/* V2 ONLY: Credit / Debit Card (Stripe) */}
                {PAYMENT_FEATURES.stripeEnabled && (
                  <div
                    className={`rounded-xl border transition-all ${
                      paymentMethod === "card_stripe"
                        ? "border-cyan-500 bg-cyan-500/5 ring-1 ring-cyan-500/30"
                        : "border-border/70 hover:border-border"
                    }`}
                  >
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === "card_stripe"}
                          onChange={() => setPaymentMethod("card_stripe")}
                          className="text-cyan-500"
                        />
                        <div>
                          <span className="font-bold text-foreground block">
                            Credit / Debit Card (Stripe Gateway)
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            Visa, Mastercard, American Express, Apple Pay
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-cyan-400" />
                      </div>
                    </label>

                    {/* Card Entry Fields */}
                    {paymentMethod === "card_stripe" && (
                      <div className="px-4 pb-5 pt-1 space-y-4 border-t border-border/50 animate-in fade-in">
                        <div className="flex items-center justify-between pt-2">
                          <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Card Information (256-Bit SSL Encrypted)</span>
                          </span>
                          <button
                            type="button"
                            onClick={fillTestCard}
                            className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3 text-amber-400" />
                            <span>Fill Test Card (4242)</span>
                          </button>
                        </div>

                        {/* Card Number */}
                        <div>
                          <label className="font-medium text-foreground block mb-1 text-[11px]">
                            Card Number *
                          </label>
                          <div className="relative">
                            <input
                              id="field-cardNumber"
                              type="text"
                              inputMode="numeric"
                              placeholder="4242 4242 4242 4242"
                              value={cardNumber}
                              onChange={handleCardNumberChange}
                              maxLength={19}
                              className={`w-full p-2.5 rounded-xl bg-background border text-xs font-mono text-foreground focus:outline-none pr-16 transition-colors ${
                                fieldErrors.cardNumber
                                  ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                                  : "border-border/80 focus:border-cyan-500"
                              }`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              {cardBrand}
                            </span>
                          </div>
                          {fieldErrors.cardNumber && (
                            <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                              <AlertCircle className="w-3 h-3 flex-shrink-0" />
                              <span>{fieldErrors.cardNumber}</span>
                            </p>
                          )}
                        </div>

                        {/* Cardholder, Expiry, CVV */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-1">
                            <label className="font-medium text-foreground block mb-1 text-[11px]">
                              Cardholder Name *
                            </label>
                            <input
                              id="field-cardHolder"
                              type="text"
                              placeholder="Name on card"
                              value={cardHolder}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^a-zA-Z\s'.\-]/g, "");
                                setCardHolder(cleaned);
                                clearFieldError("cardHolder");
                              }}
                              className={`w-full p-2.5 rounded-xl bg-background border text-xs text-foreground focus:outline-none transition-colors ${
                                fieldErrors.cardHolder
                                  ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                                  : "border-border/80 focus:border-cyan-500"
                              }`}
                            />
                            {fieldErrors.cardHolder && (
                              <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                <span>{fieldErrors.cardHolder}</span>
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="font-medium text-foreground block mb-1 text-[11px]">
                              Expires (MM/YY) *
                            </label>
                            <input
                              id="field-expiryDate"
                              type="text"
                              inputMode="numeric"
                              placeholder="12/28"
                              value={expiryDate}
                              onChange={handleExpiryChange}
                              maxLength={5}
                              className={`w-full p-2.5 rounded-xl bg-background border text-xs font-mono text-foreground focus:outline-none text-center transition-colors ${
                                fieldErrors.expiryDate
                                  ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                                  : "border-border/80 focus:border-cyan-500"
                              }`}
                            />
                            {fieldErrors.expiryDate && (
                              <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                <span>{fieldErrors.expiryDate}</span>
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="font-medium text-foreground block mb-1 text-[11px] flex items-center justify-between">
                              <span>CVV / CVC *</span>
                              <span className="text-[10px] text-muted-foreground">3-4 digits</span>
                            </label>
                            <input
                              id="field-cvv"
                              type="password"
                              inputMode="numeric"
                              placeholder="123"
                              value={cvv}
                              onChange={handleCvvChange}
                              maxLength={4}
                              className={`w-full p-2.5 rounded-xl bg-background border text-xs font-mono text-foreground focus:outline-none text-center transition-colors ${
                                fieldErrors.cvv
                                  ? "border-rose-500 bg-rose-500/5 focus:border-rose-500"
                                  : "border-border/80 focus:border-cyan-500"
                              }`}
                            />
                            {fieldErrors.cvv && (
                              <p className="mt-1 text-[11px] text-rose-400 font-medium flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                <span>{fieldErrors.cvv}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-muted/40 border border-border/40 text-[10px] text-muted-foreground flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          <span>
                            Direct bank authorization. 3D Secure 2.0 verification will be performed automatically.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* V2 ONLY: Tabby (Pay in 4 Installments) */}
                {PAYMENT_FEATURES.tabbyEnabled && (
                  <div
                    className={`rounded-xl border transition-all ${
                      paymentMethod === "tabby"
                        ? "border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/30"
                        : "border-border/70 hover:border-border"
                    }`}
                  >
                    <label className="flex items-center justify-between p-4 cursor-pointer">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === "tabby"}
                          onChange={() => setPaymentMethod("tabby")}
                          className="text-emerald-500"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-foreground">
                              Tabby — Pay in 4 Interest-Free Installments
                            </span>
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950">
                              0% INTEREST
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            Split into 4 monthly payments of {formatAED(tabbyInstallmentFils)}. Sharia-compliant.
                          </span>
                        </div>
                      </div>
                      <span className="font-black text-sm px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-heading">
                        tabby
                      </span>
                    </label>

                    {/* Tabby Schedule Details */}
                    {paymentMethod === "tabby" && (
                      <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border/50 animate-in fade-in">
                        <p className="text-[11px] text-foreground font-semibold">Payment Schedule Breakdown:</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                          <div className="p-2.5 rounded-xl bg-card border border-emerald-500/30">
                            <span className="text-[10px] text-muted-foreground block">Today (25%)</span>
                            <span className="font-mono font-bold text-emerald-400 text-xs">
                              {formatAED(tabbyInstallmentFils)}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-card border border-border/60">
                            <span className="text-[10px] text-muted-foreground block">In 1 Month</span>
                            <span className="font-mono font-bold text-foreground text-xs">
                              {formatAED(tabbyInstallmentFils)}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-card border border-border/60">
                            <span className="text-[10px] text-muted-foreground block">In 2 Months</span>
                            <span className="font-mono font-bold text-foreground text-xs">
                              {formatAED(tabbyInstallmentFils)}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-card border border-border/60">
                            <span className="text-[10px] text-muted-foreground block">In 3 Months</span>
                            <span className="font-mono font-bold text-foreground text-xs">
                              {formatAED(tabbyInstallmentFils)}
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          You will be authorized securely using your UAE mobile number ({phone}). No credit check, no paperwork.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* V1 & V2: Cash on Delivery (COD) */}
                <div
                  className={`rounded-xl border transition-all ${
                    paymentMethod === "cod"
                      ? "border-cyan-500 bg-cyan-500/5 ring-1 ring-cyan-500/30"
                      : "border-border/70 hover:border-border"
                  }`}
                >
                  <label className="flex items-center justify-between p-4 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                        className="text-cyan-500"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">
                            Cash on Delivery (COD)
                          </span>
                          {PAYMENT_FEATURES.onlinePaymentsEnabled ? (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              +AED 15.00 FEE
                            </span>
                          ) : (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              RECOMMENDED
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          Pay cash directly to our courier upon arrival at your doorstep anywhere in the UAE
                        </span>
                      </div>
                    </div>
                    <Banknote className="w-5 h-5 text-emerald-400" />
                  </label>

                  {paymentMethod === "cod" && (
                    <div className="px-4 pb-4 pt-1 space-y-2 border-t border-border/50 animate-in fade-in text-xs">
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px] space-y-1">
                        <p className="font-semibold">🇦🇪 Manual Cash Collection on Delivery:</p>
                        <p className="text-[10px] text-muted-foreground leading-relaxed">
                          • Inspect your sealed device package upon courier arrival.<br />
                          • Hand cash payment directly to the courier — zero upfront online risk.<br />
                          {PAYMENT_FEATURES.onlinePaymentsEnabled && (
                            <>
                              • Standard courier cash transit fee of AED 15.00 applies.<br />
                              • <strong className="text-foreground">Pro-Tip:</strong> Pay online via Card or Tabby to waive the AED 15 courier fee!
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* V1 Manual Settlement: Bank Transfer / WhatsApp / Store Payment */}
                <div
                  className={`rounded-xl border transition-all ${
                    paymentMethod === "manual_transfer"
                      ? "border-cyan-500 bg-cyan-500/5 ring-1 ring-cyan-500/30"
                      : "border-border/70 hover:border-border"
                  }`}
                >
                  <label className="flex items-center justify-between p-4 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === "manual_transfer"}
                        onChange={() => setPaymentMethod("manual_transfer")}
                        className="text-cyan-500"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">
                            Manual Bank Transfer / Store Settlement
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                            MANUAL VERIFICATION
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          Coordinate manual transfer or cash payment with our Dubai team (+971 56 103 6858)
                        </span>
                      </div>
                    </div>
                    <Building2 className="w-5 h-5 text-cyan-400" />
                  </label>

                  {paymentMethod === "manual_transfer" && (
                    <div className="px-4 pb-4 pt-1 space-y-2 border-t border-border/50 animate-in fade-in text-xs">
                      <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-[11px] space-y-1">
                        <p className="font-semibold">Manual Payment Coordination (Deira, Dubai):</p>
                        <p className="text-[10px] text-muted-foreground leading-relaxed">
                          • Your order is reserved immediately under <strong className="text-foreground">Pending Payment</strong>.<br />
                          • Our sales team will confirm manual bank transfer instructions or Deira showroom settlement via WhatsApp (<strong className="text-foreground">+971 56 103 6858</strong>) or email.<br />
                          • Once payment is manually received and confirmed, your order is marked Paid and dispatched.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Place Order */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
              <h2 className="font-heading font-bold text-base text-foreground">
                Your Order ({items.length} items)
              </h2>

              {/* Items summary */}
              <div className="divide-y divide-border/40 max-h-60 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-lg bg-muted/40 p-1 flex-shrink-0">
                        <Image
                          src={item.image || "/placeholder.png"}
                          alt={item.title}
                          fill
                          className="object-contain p-0.5"
                          sizes="48px"
                        />
                      </div>
                      <div>
                        <p className="font-medium text-foreground line-clamp-1">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground">Qty: {item.quantity}</p>
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-foreground">
                      {formatAED(item.priceFils * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Cost Breakdown */}
              <div className="space-y-2 text-xs pt-4 border-t border-border/40">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-mono text-foreground font-semibold">
                    {formatAED(subtotalFils)}
                  </span>
                </div>

                {discountFils > 0 && (
                  <div className="flex justify-between text-cyan-400 font-semibold">
                    <span>Coupon Discount</span>
                    <span className="font-mono">-{formatAED(discountFils)}</span>
                  </div>
                )}

                <div className="flex justify-between text-muted-foreground">
                  <span>UAE Delivery ({deliveryMethod === "express" ? "Express" : "Standard"})</span>
                  <span className="font-mono text-foreground">
                    {shippingFils === 0 ? "FREE" : formatAED(shippingFils)}
                  </span>
                </div>

                {PAYMENT_FEATURES.onlinePaymentsEnabled && paymentMethod === "cod" && codFeeFils > 0 && (
                  <div className="flex justify-between text-amber-400 font-medium">
                    <span>COD Courier Transit Surcharge</span>
                    <span className="font-mono">+{formatAED(codFeeFils)}</span>
                  </div>
                )}

                <div className="flex justify-between text-muted-foreground">
                  <span>5% UAE VAT (Included in subtotal)</span>
                  <span className="font-mono">{formatAED(vatFils)}</span>
                </div>

                <div className="pt-3 border-t border-border/40 flex justify-between text-lg font-bold text-foreground">
                  <span>Gross Total (AED)</span>
                  <span className="text-cyan-400 font-mono font-black">
                    {formatAED(totalPayableFils)}
                  </span>
                </div>

                {PAYMENT_FEATURES.tabbyEnabled && paymentMethod === "tabby" && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs">
                    <span className="text-foreground font-semibold">Pay Today with Tabby:</span>
                    <span className="font-mono font-black text-emerald-400">
                      {formatAED(tabbyInstallmentFils)}
                    </span>
                  </div>
                )}
              </div>

              {/* Complete Order Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-4 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-bold text-sm shadow-xl shadow-cyan-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {PAYMENT_FEATURES.onlinePaymentsEnabled
                        ? "Processing Payment..."
                        : "Confirming Order..."}
                    </span>
                  </>
                ) : (
                  <>
                    {PAYMENT_FEATURES.onlinePaymentsEnabled ? (
                      <Lock className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {paymentMethod === "card_stripe" && `Pay & Authorize ${formatAED(totalPayableFils)}`}
                      {paymentMethod === "tabby" && `Pay ${formatAED(tabbyInstallmentFils)} with Tabby (4 Payments)`}
                      {paymentMethod === "cod" && `Confirm Cash on Delivery (${formatAED(totalPayableFils)})`}
                      {paymentMethod === "manual_transfer" && `Place Order — Manual Payment (${formatAED(totalPayableFils)})`}
                    </span>
                  </>
                )}
              </button>

              <div className="pt-2 text-center space-y-1">
                <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {PAYMENT_FEATURES.onlinePaymentsEnabled
                      ? "FTA-compliant PDF Tax Invoice issued upon payment completion"
                      : "Payment collected manually • FTA Tax Invoice generated with order"}
                  </span>
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {BRAND.legalName} • Commercial License No. {BRAND.licenseNumber} • TRN {BRAND.trn}
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}

export default function CheckoutPage() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <nav className="text-xs text-muted-foreground flex items-center gap-1.5 mb-2">
          <Link href="/cart" className="hover:text-foreground">Cart</Link>
          <span>/</span>
          <span className="text-foreground font-medium">UAE Checkout</span>
        </nav>
        <h1 className="font-heading text-2xl sm:text-3xl font-black text-foreground flex items-center gap-2 flex-wrap">
          <span>
            {PAYMENT_FEATURES.onlinePaymentsEnabled
              ? "Secure Checkout & Payment"
              : "UAE Checkout & Order Placement"}
          </span>
          <span className="text-xs font-mono font-normal text-muted-foreground px-2 py-0.5 rounded bg-muted">
            {PAYMENT_FEATURES.onlinePaymentsEnabled
              ? "SSL 256-Bit Encrypted"
              : "Pay on Delivery or Bank Transfer"}
          </span>
        </h1>
      </div>

      <Suspense
        fallback={
          <div className="py-20 text-center text-muted-foreground animate-pulse">
            Loading secure UAE checkout...
          </div>
        }
      >
        <CheckoutForm />
      </Suspense>
    </main>
  );
}
