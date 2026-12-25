import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export const DEFAULT_COUNTRY: CountryCode = "NG";

/** Normalise to E.164 ("+2348031234567"), or null if it isn't a valid number for that country. */
export function toE164(raw: string, country: string = DEFAULT_COUNTRY): string | null {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const cc = isCountry(country) ? country : DEFAULT_COUNTRY;
  const p = parsePhoneNumberFromString(raw.trim(), cc);
  return p && p.isValid() ? p.number : null;
}

export function isCountry(value: string): value is CountryCode {
  return (getCountries() as string[]).includes(value);
}

/** Country options for the phone picker: Nigeria first, then the rest by name. */
export function phoneCountries(locale = "en"): { code: CountryCode; name: string; dial: string }[] {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const all = getCountries().map((code) => ({
    code,
    name: names.of(code) ?? code,
    dial: `+${getCountryCallingCode(code)}`,
  }));
  const ng = all.find((c) => c.code === DEFAULT_COUNTRY)!;
  return [ng, ...all.filter((c) => c.code !== DEFAULT_COUNTRY).sort((a, b) => a.name.localeCompare(b.name))];
}
