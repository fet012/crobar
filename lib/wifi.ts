export type WifiDetails = { name: string; password: string };

/** null while the env vars are missing: the page then says to ask the staff. */
export function wifiDetails(): WifiDetails | null {
  const { WIFI_NAME: name, WIFI_PASSWORD: password } = process.env;
  return name && password ? { name, password } : null;
}
