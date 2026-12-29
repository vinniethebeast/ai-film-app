import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/groei", "/studio/", "/dashboard", "/profiel", "/reset-password", "/search", "/login", "/mijn-lijst", "/share-target", "/shared-video"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
