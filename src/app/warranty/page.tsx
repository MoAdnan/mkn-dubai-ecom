import * as React from "react";
import type { Metadata } from "next";
import { ShieldCheck, Award, Wrench } from "lucide-react";
import { BRAND } from "@/lib/config/brand";

export const metadata: Metadata = {
  title: `Warranty & Quality Inspection | ${BRAND.fullName}`,
  description:
    "Multi-point inspection and UAE store warranty coverage for pre-owned mobiles, gaming electronics, and accessories.",
};

export default function WarrantyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
      <div className="text-center space-y-2">
        <span className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">
          Inspection &amp; Coverage
        </span>
        <h1 className="font-heading text-3xl sm:text-4xl font-black text-foreground">
          Store Warranty &amp; Quality Testing
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Every pre-owned phone, gaming console, and accessory is verified for full performance and UAE network compatibility.
        </p>
      </div>

      <div className="space-y-6 text-xs text-muted-foreground leading-relaxed">
        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
          <h3 className="font-heading font-bold text-sm text-foreground">
            1. Multi-Point Hardware Inspection &amp; Store Coverage
          </h3>
          <p>
            Every pre-owned mobile, gaming console, and controller sold by {BRAND.brandName} undergoes strict diagnostic testing and includes store warranty coverage (as listed per product):
          </p>
          <ul className="list-disc pl-4 space-y-1 text-foreground">
            <li><strong>Pre-Owned Mobiles:</strong> Verified battery health, Face ID / Touch ID, display uniformity, cameras, speakers, and clean UAE network/IMEI status.</li>
            <li><strong>Gaming Electronics:</strong> Console stress-testing, HDMI/USB ports, cooling performance, disc/drive checks, and controller analog/button accuracy.</li>
            <li><strong>Accessories:</strong> Verified compatibility, charging safety, and replacement warranty against manufacturing defects.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
          <h3 className="font-heading font-bold text-sm text-foreground">
            2. Serial &amp; Invoice Verification
          </h3>
          <p>
            The IMEI or serial number on your device and matching {BRAND.brandName} Tax Invoice serve as proof of purchase and warranty coverage. Physical damage, liquid ingress, or unauthorized repairs outside the store are excluded from coverage.
          </p>
        </div>
      </div>
    </main>
  );
}

