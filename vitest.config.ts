import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Test files run in parallel. They share one throwaway MongoDB, each with its own database name.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/[\\/]$/, "") } },
  test: { include: ["tests/**/*.test.ts"], globalSetup: "tests/globalSetup.ts", env: { EMAIL_LOG_FILE: join(tmpdir(), "crobar-test-email.log") }, hookTimeout: 30_000, testTimeout: 20_000 },
});
