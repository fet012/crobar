import { venueConfig } from "./venue.config";

/** The site's public address, no trailing slash. On the live site a missing APP_URL falls back to the real address, so emails still go out. */
export function appUrl(): string {
  const url = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return url || (process.env.NODE_ENV === "production" ? venueConfig.url : "http://localhost:3000");
}
