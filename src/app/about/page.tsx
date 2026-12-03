import * as React from "react";
import type { Metadata } from "next";
import { Building2, ShieldCheck, Truck, Award, CheckCircle2 } from "lucide-react";
import { BRAND } from "@/lib/config/brand";

export const metadata: Metadata = {
  title: `About Us | ${BRAND.fullName}`,
  description: `Learn more about ${BRAND.legalName}, Dubai's trusted store for quality-tested pre-owned mobiles, gaming electronics, and accessories.`,
};

export default function AboutPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="text-center space-y-4">
        <span className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">
          About {BRAND.primaryName} {BRAND.secondaryName}
        </span>
        <h1 className="font-heading text-3xl sm:text-5xl font-black text-foreground">
          Trusted Pre-Owned Mobiles, Gaming &amp; Accessories
        </h1>
        <p className="text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Founded in Dubai, {BRAND.legalName} specializes in thoroughly inspected pre-owned smartphones, gaming consoles &amp; electronics, and genuine accessories—paired with transparent 5% FTA VAT compliance and express fulfillment across all seven Emirates.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-card border border-border/80 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <h3 className="font-heading font-bold text-base text-foreground">
            Dubai Commercial Registration
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {BRAND.legalName} operates under Dubai Commercial License No. <strong>{BRAND.licenseNumber}</strong> with headquarters and primary fulfillment center in {BRAND.showroomLocation}.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border/80 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-heading font-bold text-base text-foreground">
            Federal Tax Authority (FTA) Registered
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Fully registered for UAE Value Added Tax under TRN: <strong>{BRAND.trn}</strong>. Every order receives a sequential, gapless Tax Invoice with explicit VAT line accounting.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border/80 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <h3 className="font-heading font-bold text-base text-foreground">
            Multi-Point Quality Inspection
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Every pre-owned mobile phone, gaming console, and hardware unit undergoes full battery, display, port, and diagnostic testing before listing—alongside genuine mobile &amp; gaming accessories and store warranty protection.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-card border border-border/80 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <h3 className="font-heading font-bold text-base text-foreground">
            Express Emirates Fulfillment
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Same-day 4-hour delivery in Dubai and Sharjah, and guaranteed next-day dispatch to Abu Dhabi, Ajman, RAK, UAQ, and Fujairah.
          </p>
        </div>
      </div>
    </main>
  );
}

