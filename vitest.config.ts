import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations("migrations");
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            SITE_URL: "http://localhost:8787",
            TURNSTILE_SITE_KEY: "1x00000000000000000000BB", // Turnstile test site key: invisible, always passes
            TURNSTILE_SECRET: "1x0000000000000000000000000000000AA", // Turnstile test secret: always passes
            SESSION_KEY: "vitest-only-session-key-0123456789abcdef0123",
          },
        },
      }),
    ],
    test: { setupFiles: ["./test/apply-migrations.ts"] },
  };
});
