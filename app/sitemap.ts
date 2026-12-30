import type { MetadataRoute } from "next";
import { venueConfig } from "@/lib/venue.config";

/** /sitemap.xml: indexable pages only. Add /privacy when the lawyer's text is live and its noindex is gone. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { url, links } = venueConfig;
  return [{ url: `${url}/` }, { url: url + links.whatsOn }, { url: links.menu }];
}
