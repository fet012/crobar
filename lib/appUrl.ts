/** The site's public address, no trailing slash. In production a missing APP_URL is an error, never a guess. */
export function appUrl(): string {
  const url = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (url) return url;
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL is not set");
  return "http://localhost:3000";
}
