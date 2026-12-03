import * as React from "react";
import type { Metadata } from "next";
import { RotateCcw, ShieldCheck, CheckCircle2 } from "lucide-react";
import { BRAND } from "@/lib/config/brand";

export const metadata: Metadata = {
  title: `Returns & Refund Policy | ${BRAND.fullName}`,
  description:
    "7-day return and exchange policy for pre-owned mobiles, gaming electronics, and accessories in the UAE.",
};

export default function ReturnsPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
      <div className="text-center space-y-2">
        <span className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">
          Customer Assurance
        </span>
        <h1 className="font-heading text-3xl sm:text-4xl font-black text-foreground">
          Returns & Refund Policy
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Simple, transparent return guidelines in accordance with UAE Consumer Protection Law.
        </p>
      </div>

      <div className="space-y-6 text-xs text-muted-foreground leading-relaxed">
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
          <h3 className="font-heading font-bold text-sm text-foreground">
            1. 7-Day Return &amp; Exchange Window
          </h3>
          <p>
            You may return or exchange any pre-owned mobile, gaming device, or accessory within 7 days of delivery, provided the item is returned in the same condition as delivered with all included accessories and original packaging (or unopened seals for new accessories).
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
          <h3 className="font-heading font-bold text-sm text-foreground">
            2. Hardware Defects Upon Delivery
          </h3>
          <p>
            If a device exhibits an unreported hardware fault within 48 hours of delivery, contact us immediately. Following verification by our Dubai technical team, we will issue a direct replacement or full refund.
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
          <h3 className="font-heading font-bold text-sm text-foreground">
            3. Tax Credit Notes & Refund Processing
          </h3>
          <p>
            In compliance with UAE Federal Tax Authority rules, when an invoice is refunded, an official <strong>Credit Note</strong> is generated referencing the original Tax Invoice number. Refunds are issued via UAE bank transfer, original payment method, or cash receipt within 3-5 business days.
          </p>
        </div>
      </div>
    </main>
  );
}

