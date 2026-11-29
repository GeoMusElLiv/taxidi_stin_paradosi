import { describe, expect, it } from "vitest";
import { issueSession, readSession, verifyTurnstile } from "../src/session";

const KEY = "test-session-key-0123456789abcdef0123456789";
const NOW = Date.UTC(2026, 10, 29, 12, 0, 0);
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type Seen = { url: string; method: string; form: Record<string, string> };

function stubFetch(answer: unknown, seen: Seen[] = []): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const form = Object.fromEntries(await request.formData()) as Record<string, string>;
    seen.push({ url: request.url, method: request.method, form });
    return Response.json(answer);
  }) as typeof fetch;
}

describe("verifyTurnstile", () => {
  it("verifyTurnstile sends the form fields and trusts only success:true", async () => {
    const seen: Seen[] = [];
    expect(await verifyTurnstile("secret-x", "token-y", "203.0.113.7", stubFetch({ success: true }, seen))).toBe(true);
    expect(seen).toEqual([
      { url: SITEVERIFY, method: "POST", form: { secret: "secret-x", response: "token-y", remoteip: "203.0.113.7" } },
    ]);
    expect(await verifyTurnstile("s", "t", "203.0.113.7", stubFetch({ success: false }))).toBe(false);
    expect(await verifyTurnstile("s", "t", "203.0.113.7", stubFetch({ success: "true" }))).toBe(false);
    const broken = (async () => new Response("bad gateway", { status: 502 })) as typeof fetch;
    expect(await verifyTurnstile("s", "t", "203.0.113.7", broken)).toBe(false);
    const offline = (async () => { throw new TypeError("network"); }) as typeof fetch;
    expect(await verifyTurnstile("s", "t", "203.0.113.7", offline)).toBe(false);
  });

  it("leaves out remoteip when the address is unknown", async () => {
    const seen: Seen[] = [];
    await verifyTurnstile("s", "t", "local", stubFetch({ success: true }, seen));
    expect(seen[0].form).toEqual({ secret: "s", response: "t" });
  });
});

describe("session cookie", () => {
  it("issueSession sets HttpOnly, Secure, SameSite=Strict, Path=/api and Max-Age=7200", async () => {
    const { cookie, sid } = await issueSession(KEY, NOW);
    const [pair, ...attributes] = cookie.split("; ");
    expect(sid).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(pair).toMatch(new RegExp(`^tsp=${sid}\\.${NOW / 1000 + 7200}\\.[A-Za-z0-9_-]{43}$`));
    expect(attributes.sort()).toEqual(["HttpOnly", "Max-Age=7200", "Path=/api", "SameSite=Strict", "Secure"]);
    expect((await issueSession(KEY, NOW)).sid).not.toBe(sid);
  });

  it("readSession accepts its own cookie and rejects tampering, expiry and absence", async () => {
    const { cookie, sid } = await issueSession(KEY, NOW);
    const pair = cookie.split(";")[0];
    const [s, exp, mac] = pair.slice("tsp=".length).split(".");
    expect(await readSession(KEY, pair, NOW + 1000)).toEqual({ sid });
    expect(await readSession(KEY, `theme=dark; ${pair}; lang=el`, NOW)).toEqual({ sid });
    expect(await readSession(KEY, `tsp=${s}.${Number(exp) + 3600}.${mac}`, NOW)).toBeNull();
    expect(await readSession(KEY, `tsp=${s.startsWith("A") ? "B" : "A"}${s.slice(1)}.${exp}.${mac}`, NOW)).toBeNull();
    expect(await readSession("another-session-key-0123456789abcdef0123", pair, NOW)).toBeNull();
    expect(await readSession(KEY, pair, NOW + 7200 * 1000)).toBeNull();
    expect(await readSession(KEY, null, NOW)).toBeNull();
    expect(await readSession(KEY, "tsp=garbage", NOW)).toBeNull();
    expect(await readSession(KEY, "tsp=a.b.c!", NOW)).toBeNull();
  });

  it("refuses to sign or read with a missing or short key", async () => {
    await expect(issueSession("", NOW)).rejects.toThrow();
    await expect(issueSession("short", NOW)).rejects.toThrow();
    await expect(readSession("", "tsp=a.1.b", NOW)).rejects.toThrow();
  });
});
