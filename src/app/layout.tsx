import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { CartProvider } from "@/components/cart-provider";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { WhatsAppFloatingButton } from "@/components/whatsapp-button";
import { BRAND } from "@/lib/config/brand";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.fullName} | Pre-Owned Mobiles, Gaming Electronics & Accessories`,
    template: `%s | ${BRAND.brandName}`,
  },
  description:
    "Dubai's trusted store for quality-tested pre-owned mobiles, gaming consoles & electronics, and genuine accessories in the UAE. Multi-point inspected with store warranty and fast Emirates delivery.",
  keywords: [
    "Pre-Owned Mobiles Dubai",
    "Used Smartphones UAE",
    "Pre-Owned iPhone Dubai",
    "Gaming Electronics Dubai",
    "Used Gaming Consoles UAE",
    "Gaming Accessories Dubai",
    "Mobile Accessories UAE",
    "Buy Used Phones Online UAE",
  ],
  authors: [{ name: BRAND.legalName }],
  creator: BRAND.fullName,
  openGraph: {
    type: "website",
    locale: "en_AE",
    url: BRAND.siteUrl,
    title: `${BRAND.fullName} | Pre-Owned Mobiles, Gaming Electronics & Accessories`,
    description:
      "Quality-tested pre-owned mobiles, gaming electronics, and accessories delivered across all 7 Emirates. Inspection-verified with store warranty & 5% VAT tax invoices.",
    siteName: BRAND.fullName,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <CartProvider>
            <div className="flex flex-col min-h-screen">
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
              <WhatsAppFloatingButton />
            </div>
          </CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
