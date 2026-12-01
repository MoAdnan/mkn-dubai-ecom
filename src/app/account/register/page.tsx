"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  User,
  Phone,
  ArrowRight,
  AlertCircle,
  MapPin,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { registerUserAction } from "@/app/actions/auth";

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "";

  // Profile Fields
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  // Delivery Address Fields
  const [emirate, setEmirate] = React.useState("Dubai");
  const [area, setArea] = React.useState("");
  const [streetAddress, setStreetAddress] = React.useState("");
  const [buildingName, setBuildingName] = React.useState("");
  const [apartmentNumber, setApartmentNumber] = React.useState("");

  // Corporate B2B
  const [isB2B, setIsB2B] = React.useState(false);
  const [companyName, setCompanyName] = React.useState("");
  const [trn, setTrn] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await registerUserAction({
        fullName,
        email,
        phone,
        password,
        emirate,
        area,
        streetAddress,
        buildingName,
        apartmentNumber,
        isB2B,
        companyName,
        trn,
      });

      if (!res.success) {
        setError(res.error || "Failed to register account.");
        return;
      }

      setSuccess(true);
      const target = redirectUrl && !redirectUrl.startsWith("/admin") ? redirectUrl : "/account";
      setTimeout(() => {
        router.push(target);
        router.refresh();
      }, 900);
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred during account creation.");
    } finally {
      setLoading(false);
    }
  };

  const loginHref = redirectUrl
    ? `/account/login?redirect=${encodeURIComponent(redirectUrl)}`
    : "/account/login";

  return (
    <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-2xl space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-violet-600 p-[1px] mx-auto shadow-md shadow-cyan-500/20">
          <div className="w-full h-full bg-background rounded-[15px] flex items-center justify-center font-heading font-black text-transparent bg-clip-text bg-gradient-to-br from-cyan-400 to-violet-400 text-base">
            MK
          </div>
        </div>
        <h1 className="font-heading text-2xl font-black text-foreground">
          Create Your MKN Profile
        </h1>
        <p className="text-xs text-muted-foreground">
          Create an account to place orders, save your UAE delivery address, and access official FTA tax invoices.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <div>
            <span className="font-bold block">Profile Created!</span>
            <span>
              {redirectUrl
                ? "Your profile & address are saved. Returning to checkout..."
                : "Account saved. Redirecting to your account..."}
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4 text-xs">
        <div>
          <label className="font-medium text-foreground block mb-1">
            Full Legal Name *
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              required
              placeholder="e.g. Adnan Al-Hashimi"
              value={fullName}
              onChange={(e) => setFullName(e.target.value.replace(/[^a-zA-Z\s'.\-]/g, ""))}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="font-medium text-foreground block mb-1">
            Email Address *
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="email"
              required
              placeholder="name@example.ae"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="font-medium text-foreground block mb-1">
            UAE Mobile Phone *
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="tel"
              inputMode="numeric"
              required
              placeholder="056 103 6858 or +971 56 103 6858"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="font-medium text-foreground block mb-1">
            Password (min 6 characters) *
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Saved UAE Delivery Address Section */}
        <div className="pt-3 border-t border-border/40 space-y-3">
          <p className="font-semibold text-foreground flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            <span>Default UAE Delivery Address *</span>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-foreground block mb-1">Emirate *</label>
              <select
                value={emirate}
                onChange={(e) => setEmirate(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs cursor-pointer"
              >
                <option value="Dubai">Dubai</option>
                <option value="Abu Dhabi">Abu Dhabi</option>
                <option value="Sharjah">Sharjah</option>
                <option value="Ajman">Ajman</option>
                <option value="Ras Al Khaimah">Ras Al Khaimah</option>
                <option value="Umm Al Quwain">Umm Al Quwain</option>
                <option value="Fujairah">Fujairah</option>
              </select>
            </div>

            <div>
              <label className="font-medium text-foreground block mb-1">Area / District *</label>
              <input
                type="text"
                required
                placeholder="e.g. Deira / Downtown Dubai"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-medium text-foreground block mb-1">Street Address *</label>
              <input
                type="text"
                required
                placeholder="e.g. Al Rigga Street / Sheikh Zayed Road"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
              />
            </div>

            <div>
              <label className="font-medium text-foreground block mb-1">Building / Villa *</label>
              <input
                type="text"
                required
                placeholder="e.g. Al Noor Tower / Villa 12"
                value={buildingName}
                onChange={(e) => setBuildingName(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
              />
            </div>

            <div>
              <label className="font-medium text-foreground block mb-1">Apt / Suite / Unit *</label>
              <input
                type="text"
                required
                placeholder="e.g. Apt 402 / Suite 10"
                value={apartmentNumber}
                onChange={(e) => setApartmentNumber(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 focus:outline-none focus:border-cyan-500 text-xs"
              />
            </div>
          </div>
        </div>

        {/* B2B TRN Toggle */}
        <div className="pt-2 border-t border-border/40">
          <label className="flex items-center gap-2 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={isB2B}
              onChange={(e) => setIsB2B(e.target.checked)}
              className="rounded border-border text-cyan-500"
            />
            <span>Register as a UAE Corporate / B2B Account</span>
          </label>

          {isB2B && (
            <div className="space-y-3 mt-3 p-3 bg-muted/30 rounded-xl border border-border/40">
              <div>
                <label className="font-medium text-foreground block mb-1">
                  Company Registered Name
                </label>
                <input
                  type="text"
                  placeholder="Tech Solutions L.L.C."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full p-2 rounded-lg bg-background border border-border/80 text-xs"
                />
              </div>
              <div>
                <label className="font-medium text-foreground block mb-1">
                  Federal Tax Authority TRN (15 Digits)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={15}
                  placeholder="100XXXXXXXXXXXX"
                  value={trn}
                  onChange={(e) => setTrn(e.target.value.replace(/\D/g, "").slice(0, 15))}
                  className="w-full p-2 rounded-lg bg-background border border-border/80 text-xs font-mono"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || success}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating Profile & Saving Address...</span>
            </>
          ) : (
            <>
              <span>Create Profile & Continue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      <div className="pt-4 border-t border-border/40 text-center text-xs text-muted-foreground">
        Already have a profile?{" "}
        <Link href={loginHref} className="text-cyan-400 font-semibold hover:underline">
          Sign In
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <main className="max-w-lg mx-auto px-4 py-12">
      <Suspense
        fallback={
          <div className="p-12 rounded-3xl border border-border/80 bg-card text-center flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
            <p className="text-xs text-muted-foreground">Loading Profile Registration...</p>
          </div>
        }
      >
        <RegisterContent />
      </Suspense>
    </main>
  );
}
