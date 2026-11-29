/** The shape of a Workers rate-limiting binding, so tests can pass a counting fake. */
export interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** True when every limiter lets its key through. Every limiter counts the call. */
export async function allowed(pairs: Array<[Limiter, string]>): Promise<boolean> {
  const outcomes = await Promise.all(pairs.map(([limiter, key]) => limiter.limit({ key })));
  return outcomes.every((outcome) => outcome.success);
}
