/**
 * CENTRALIZED BRAND & COMPANY IDENTITY CONFIGURATION
 * --------------------------------------------------
 * Update your logo, company name, legal registration, TRN, address,
 * and contact details here in ONE place and it automatically updates
 * across the entire storefront, admin portal, metadata, emails, and PDF tax invoices.
 */
export const BRAND = {
  /**
   * LOGO CONFIGURATION
   * - To use an image logo (e.g. from /public/logo.png), set `logoImageUrl: "/logo.png"`.
   * - Leave `logoImageUrl: null` to render the crisp gradient monogram badge (`logoInitials`).
   */
  logoImageUrl: null as string | null,
  logoInitials: "MKN",

  /**
   * COMPANY & STOREFRONT NAMES
   */
  primaryName: "MKN",
  secondaryName: "ELECTRONICS",
  shortName: "MKN",
  brandName: "MKN Dubai",
  fullName: "MKN Electronics Dubai",
  legalName: "MKN Electronics",

  /**
   * LOCATION & TAGLINE
   */
  locationTagline: "Dubai • United Arab Emirates",
  showroomLocation: "Deira, Dubai, UAE",
  warehouseAddress: "Dubai, United Arab Emirates",

  /**
   * CONTACT, SUPPORT & DOMAIN
   */
  phoneDisplay: "+971 56 103 6858",
  phoneDigits: "971561036858",
  supportEmail: "support@mkn-dubai.ae",
  ordersFromEmail: "orders@mkn-dubai.ae",
  siteUrl: "https://mkn-dubai-ecom.vercel.app",
  sitemapDomain: "https://mkn-dubai.ae",

  /**
   * IDENTIFIERS
   */
  skuPrefix: "MKN",
} as const;

