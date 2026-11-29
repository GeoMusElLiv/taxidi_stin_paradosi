// Test-only binding, filled in vitest.config.ts from the files in migrations/.
declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
