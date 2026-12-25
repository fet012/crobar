import { expect, test } from "vitest";
import { isWithinOpeningHours } from "@/lib/lagos";

const at = (iso: string) => new Date(iso); // Lagos = UTC + 1

test("hours not confirmed yet: always counts as open", () => {
  expect(isWithinOpeningHours(null, at("2027-01-01T03:00:00Z"))).toBe(true);
});
test("opens at the opening minute, in Lagos time", () => {
  const h = { open: "12:00", close: "23:00" };
  expect(isWithinOpeningHours(h, at("2027-01-01T10:59:00Z"))).toBe(false);
  expect(isWithinOpeningHours(h, at("2027-01-01T11:00:00Z"))).toBe(true);
  expect(isWithinOpeningHours(h, at("2027-01-01T22:00:00Z"))).toBe(false);
});
test("closing at or after midnight", () => {
  expect(isWithinOpeningHours({ open: "12:00", close: "00:00" }, at("2027-01-01T22:59:00Z"))).toBe(true);
  expect(isWithinOpeningHours({ open: "12:00", close: "00:00" }, at("2027-01-01T23:00:00Z"))).toBe(false);
  expect(isWithinOpeningHours({ open: "12:00", close: "02:00" }, at("2027-01-02T00:30:00Z"))).toBe(true);
});
