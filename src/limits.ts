/** The shape of a Workers rate-limiting binding, so tests can pass a counting fake. */
export interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/**
 * The key a per-address limit counts by. One IPv6 host usually holds a whole /64 network and can use a new
 * address for every request, so an IPv6 address counts by its /64; an IPv4 address counts by itself.
 */
export function limitKey(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const groups = ip.includes("::")
    ? [...headGroups, ...Array<string>(Math.max(0, 8 - headGroups.length - tailGroups.length)).fill("0"), ...tailGroups]
    : headGroups;
  return `${groups.slice(0, 4).map((group) => parseInt(group || "0", 16).toString(16)).join(":")}::/64`;
}

/** True when every limiter lets its key through. Every limiter counts the call. */
export async function allowed(pairs: Array<[Limiter, string]>): Promise<boolean> {
  const outcomes = await Promise.all(pairs.map(([limiter, key]) => limiter.limit({ key })));
  return outcomes.every((outcome) => outcome.success);
}
