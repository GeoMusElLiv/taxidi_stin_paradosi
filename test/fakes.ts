import type { Limiter } from "../src/limits";

/** A limiter that allows `max` calls per key and records every key it saw. */
export function fakeLimiter(max: number): Limiter & { calls: Map<string, number> } {
  const calls = new Map<string, number>();
  return {
    calls,
    async limit({ key }) {
      const count = (calls.get(key) ?? 0) + 1;
      calls.set(key, count);
      return { success: count <= max };
    },
  };
}
