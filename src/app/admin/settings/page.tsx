"use client";

import * as React from "react";
import { Settings, Save, CheckCircle2, ShieldCheck, Building2, Lock } from "lucide-react";
import { PAYMENT_FEATURES, STORE_VERSION } from "@/lib/config/version";
import { BRAND } from "@/lib/config/brand";

export default function AdminSettingsPage() {
  const [storeName, setStoreName] = React.useState<string>(BRAND.legalName);
  const [tagline, setTagline] = React.useState("Dubai's Premier Flagship Electronics Destination");
  const [licenseNumber, setLicenseNumber] = React.useState<string>(BRAND.licenseNumber);
  const [trn, setTrn] = React.useState<string>(BRAND.trn);
  const [vatRate, setVatRate] = React.useState(5.0);
  const [freeShippingThresholdAED, setFreeShippingThresholdAED] = React.useState(250);
  const [standardDeliveryFeeAED, setStandardDeliveryFeeAED] = React.useState(20);
  const [expressDeliveryFeeAED, setExpressDeliveryFeeAED] = React.useState(35);
  const [codEnabled, setCodEnabled] = React.useState(true);
  const [manualTransferEnabled, setManualTransferEnabled] = React.useState(true);
  const [stripeEnabled, setStripeEnabled] = React.useState(PAYMENT_FEATURES.stripeEnabled);
  const [tabbyEnabled, setTabbyEnabled] = React.useState(PAYMENT_FEATURES.tabbyEnabled);
  const [telrEnabled, setTelrEnabled] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-black text-foreground">
          Store Settings & UAE Compliance
        </h1>
        <p className="text-xs text-muted-foreground">
          Federal Tax Authority (FTA) parameters, trade licensing, emirates delivery rates, and payment gateways.
        </p>
      </div>

      {saved && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Store and tax settings successfully saved and applied.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* 1. Legal Entity & Tax */}
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
          <h2 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-400" />
            <span>UAE Tax & Commercial Registration</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold block mb-1">Registered Trade Name</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Dubai Commercial License No.</label>
              <input
                type="text"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Tax Registration Number (TRN)</label>
              <input
                type="text"
                value={trn}
                onChange={(e) => setTrn(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">VAT Rate (%)</label>
              <input
                type="number"
                step="0.01"
                value={vatRate}
                onChange={(e) => setVatRate(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {/* 2. UAE Delivery Rates */}
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
          <h2 className="font-heading font-bold text-sm text-foreground">
            UAE Shipping Configuration (AED)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold block mb-1">Free Delivery Min. Order</label>
              <input
                type="number"
                value={freeShippingThresholdAED}
                onChange={(e) => setFreeShippingThresholdAED(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Standard Delivery Fee</label>
              <input
                type="number"
                value={standardDeliveryFeeAED}
                onChange={(e) => setStandardDeliveryFeeAED(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Express Same-Day Fee</label>
              <input
                type="number"
                value={expressDeliveryFeeAED}
                onChange={(e) => setExpressDeliveryFeeAED(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {/* 3. V1 vs V2 Payment Mode Separation */}
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-heading font-bold text-sm text-foreground">
                Payment Configuration (v1 Manual vs v2 Online Gateways)
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Active Release Mode: <strong className="text-cyan-400 font-mono uppercase">{STORE_VERSION}</strong>{" "}
                {PAYMENT_FEATURES.onlinePaymentsEnabled
                  ? "(Online Payment Gateways Active)"
                  : "(Manual Payment Collection Only — Online Gateways Disabled)"}
              </p>
            </div>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 w-fit">
              {PAYMENT_FEATURES.onlinePaymentsEnabled ? "V2 ONLINE MODE" : "V1 SAFE MANUAL MODE"}
            </span>
          </div>

          <div className="space-y-3">
            {/* V1 Active Manual Methods */}
            <label className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/60 cursor-pointer">
              <div>
                <span className="font-semibold text-foreground block">
                  [v1 Active] Cash on Delivery (COD)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Customer pays cash directly to courier on arrival
                </span>
              </div>
              <input
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="w-4 h-4 text-cyan-500 rounded"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/60 cursor-pointer">
              <div>
                <span className="font-semibold text-foreground block">
                  [v1 Active] Manual Bank Transfer / Showroom Settlement
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Manual confirmation via WhatsApp (+971 56 103 6858) or bank receipt before dispatch
                </span>
              </div>
              <input
                type="checkbox"
                checked={manualTransferEnabled}
                onChange={(e) => setManualTransferEnabled(e.target.checked)}
                className="w-4 h-4 text-cyan-500 rounded"
              />
            </label>

            {/* V2 Future Online Gateways */}
            <div className="pt-2 border-t border-border/40 space-y-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>v2 Future Online Gateways (Locked in v1 — Set NEXT_PUBLIC_STORE_VERSION=v2 to enable)</span>
              </p>

              <label className="flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-border/50 opacity-65">
                <div>
                  <span className="font-semibold text-foreground block">[v2] Stripe Gateway</span>
                  <span className="text-[11px] text-muted-foreground">
                    Visa, Mastercard, Apple Pay (Requires v2 bank setup)
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={!PAYMENT_FEATURES.onlinePaymentsEnabled}
                  checked={stripeEnabled}
                  onChange={(e) => setStripeEnabled(e.target.checked)}
                  className="w-4 h-4 text-cyan-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-border/50 opacity-65">
                <div>
                  <span className="font-semibold text-foreground block">[v2] Tabby BNPL</span>
                  <span className="text-[11px] text-muted-foreground">
                    Pay in 4 interest-free installments (Requires v2)
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={!PAYMENT_FEATURES.onlinePaymentsEnabled}
                  checked={tabbyEnabled}
                  onChange={(e) => setTabbyEnabled(e.target.checked)}
                  className="w-4 h-4 text-cyan-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-border/50 opacity-65">
                <div>
                  <span className="font-semibold text-foreground block">[v2] Telr / PayTabs UAE</span>
                  <span className="text-[11px] text-muted-foreground">
                    Local UAE debit cards & GCC gateways (Requires v2)
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={!PAYMENT_FEATURES.onlinePaymentsEnabled}
                  checked={telrEnabled}
                  onChange={(e) => setTelrEnabled(e.target.checked)}
                  className="w-4 h-4 text-cyan-500 rounded"
                />
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 text-black font-bold text-xs hover:bg-cyan-400 shadow-lg shadow-cyan-500/20 transition-all"
        >
          <Save className="w-4 h-4" />
          <span>Save Configuration</span>
        </button>
      </form>
    </div>
  );
}

