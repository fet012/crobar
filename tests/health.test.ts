import mongoose from "mongoose";
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { useTestDb } from "./testDb";

useTestDb("health");
afterEach(() => {
  vi.restoreAllMocks();
});

test("answers 200 when the site and database are up, never cached", async () => {
  const res = await GET();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toEqual({ ok: true });
});

test("answers 503 without details when the database is down", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(mongoose.connection.db!, "admin").mockImplementation(() => {
    throw new Error("mongodb://user:secret@host");
  });
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ ok: false });
});
