import type { MetadataRoute } from "next";
import { venueConfig } from "@/lib/venue.config";

/** /robots.txt (brief, step 12). Night photos are the one thing under /api/ that public pages show. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/nights/"], disallow: ["/admin", "/api/", "/unsubscribe", "/join"] },
    sitemap: `${venueConfig.url}/sitemap.xml`,
  };
}
