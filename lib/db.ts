import mongoose from "mongoose";

// One cached connection per process (survives Next.js dev hot reloads).
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { __crobarMongoose?: Cache };
const cache: Cache = g.__crobarMongoose ?? (g.__crobarMongoose = { conn: null, promise: null });

export async function dbConnect(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10_000,
      // Indexes are created by `npm run db:indexes` / `npm run seed:teams`, not on every cold start.
      autoIndex: process.env.NODE_ENV !== "production",
    });
  }
  try {
    cache.conn = await cache.promise;
  } catch (e) {
    cache.promise = null;
    throw e;
  }
  return cache.conn;
}

/** True for MongoDB duplicate-key errors (code 11000), used by race-safe upserts and claims. */
export function isDuplicateKey(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;
}
