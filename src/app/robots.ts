import { MetadataRoute } from "next";
import { BRAND } from "@/lib/config/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/account/", "/checkout/"],
      },
    ],
    sitemap: `${BRAND.sitemapDomain}/sitemap.xml`,
  };
}

