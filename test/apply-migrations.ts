import { applyD1Migrations, env } from "cloudflare:test";
import { seed } from "./seed";

// Runs before each test file: the schema from migrations/ and the synthetic rows of seed.ts.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
await seed(env.DB);
