import * as React from "react";
import type { Metadata } from "next";
import { PAYMENT_FEATURES } from "@/lib/config/version";
import { BRAND } from "@/lib/config/brand";

export const metadata: Metadata = {
  title: `Frequently Asked Questions | ${BRAND.fullName}`,
  description:
    "Answers to common questions about pre-owned mobiles, gaming electronics, accessories, store warranty, UAE delivery, and VAT tax invoices.",
};

const FAQS = [
  {
    q: `Are pre-owned mobiles and gaming electronics sold by ${BRAND.brandName} tested and covered by warranty?`,
    a: "Yes, 100%. Every pre-owned smartphone, gaming console, and electronic device undergoes strict multi-point hardware, display, battery health, and connectivity diagnostics before listing, and includes store warranty coverage alongside original serial/IMEI verification.",
  },
  {
    q: "How does Same-Day Express Delivery in Dubai work?",
    a: "Orders placed before 4:00 PM GST for Dubai and Sharjah addresses are dispatched directly from our Dubai fulfillment center and delivered within 4 hours. Standard delivery across other Emirates takes 1 to 2 business days.",
  },
  {
    q: "Do your prices include the 5% UAE VAT?",
    a: "Yes. In accordance with UAE Federal Tax Authority (FTA) retail regulations, all prices displayed on our website are inclusive of 5% VAT. A sequential, FTA-compliant Tax Invoice is generated automatically for your order.",
  },
  {
    q: "Can I receive a Full Tax Invoice with my company's TRN for B2B procurement?",
    a: "Absolutely. During checkout, toggle the 'Corporate / B2B Order' checkbox and input your company name and 15-digit UAE TRN. Our system will automatically produce a Full Tax Invoice showing both supplier and buyer TRN for your VAT tax return filing.",
  },
  {
    q: "What payment methods are supported?",
    a: PAYMENT_FEATURES.onlinePaymentsEnabled
      ? "We accept Visa, Mastercard, Apple Pay via our 256-bit SSL encrypted Stripe gateway, Tabby Pay in 4, as well as Cash on Delivery (COD) across all seven Emirates."
      : `We accept Cash on Delivery (COD) across all seven Emirates, UAE Bank Transfer, or settlement at our ${BRAND.showroomLocation} showroom.`,
  },
  {
    q: "What is your return policy for pre-owned devices and accessories?",
    a: "We offer a 7-day return and exchange window for items returned in their exact delivered condition (and unopened packaging for sealed accessories). If any verified hardware issue occurs upon delivery, we provide prompt replacement or a full refund.",
  },
];

export default function FAQPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
      <div className="text-center space-y-2">
        <span className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">
          Help Center
        </span>
        <h1 className="font-heading text-3xl sm:text-4xl font-black text-foreground">
          Frequently Asked Questions
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Everything you need to know about buying pre-owned mobiles, gaming electronics, and accessories with {BRAND.brandName}.
        </p>
      </div>

      <div className="space-y-4 pt-4">
        {FAQS.map((faq, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border/80 bg-card p-5 space-y-2"
          >
            <h3 className="font-heading font-bold text-sm sm:text-base text-foreground">
              {faq.q}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {faq.a}
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}

