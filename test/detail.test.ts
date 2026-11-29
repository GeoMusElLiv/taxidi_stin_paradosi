import { createExecutionContext, env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createHandler, type Deps } from "../src/index";
import { issueSession } from "../src/session";
import type { SongDetail } from "../src/songs";
import { fakeLimiter } from "./fakes";
import { IDS, LYRIC, TEXTS } from "./seed";

const NOW = Date.UTC(2026, 10, 29, 12, 0, 0);
const IP = "203.0.113.7";

function makeCall(overrides: Partial<Deps> = {}) {
  const handle = createHandler({
    now: () => NOW,
    verifyTurnstile: async () => true,
    limiters: () => ({ api: fakeLimiter(1000), ip: fakeLimiter(1000), session: fakeLimiter(1000) }),
    ...overrides,
  });
  return (path: string, init: RequestInit = {}) =>
    handle(new Request(`http://example.com${path}`, init), env, createExecutionContext());
}

async function sessionPair(): Promise<{ cookie: string; sid: string }> {
  const { cookie, sid } = await issueSession(env.SESSION_KEY, NOW);
  return { cookie: cookie.split(";")[0], sid };
}

describe("POST /api/session", () => {
  it("POST /api/session: 204 with cookie when verified, 403 when not, 400 without token", async () => {
    const seen: string[][] = [];
    const call = makeCall({
      verifyTurnstile: async (secret, token, ip) => {
        seen.push([secret, token, ip]);
        return token === "good";
      },
    });
    const post = (body: string) =>
      call("/api/session", { method: "POST", body, headers: { "Content-Type": "application/json", "CF-Connecting-IP": IP } });

    const ok = await post(JSON.stringify({ token: "good" }));
    expect(ok.status).toBe(204);
    expect(ok.headers.get("Set-Cookie")).toMatch(/^tsp=[A-Za-z0-9_-]{22}\.\d+\.[A-Za-z0-9_-]{43}; /);
    expect(ok.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(seen).toEqual([[env.TURNSTILE_SECRET, "good", IP]]);

    const refused = await post(JSON.stringify({ token: "bad" }));
    expect(refused.status).toBe(403);
    expect(refused.headers.get("Set-Cookie")).toBeNull();
    expect(await refused.json()).toEqual({ error: "turnstile" });

    for (const body of ["{}", "not json", "null", JSON.stringify({ token: 5 }), JSON.stringify({ token: "" }),
      JSON.stringify({ token: "x".repeat(2049) })]) {
      const bad = await post(body);
      expect(bad.status).toBe(400);
      expect(await bad.json()).toEqual({ error: "bad_request" });
    }
    expect(seen).toHaveLength(2);
  });
});

describe("GET /api/songs/{id}", () => {
  it("GET /api/songs/{id} without cookie returns 401 session", async () => {
    const call = makeCall();
    const none = await call(`/api/songs/${IDS.withPlace}`);
    expect(none.status).toBe(401);
    expect(await none.json()).toEqual({ error: "session" });
    const { cookie } = await sessionPair();
    const at = cookie.length - 10; // inside the signature
    const forgedCookie = `${cookie.slice(0, at)}${cookie[at] === "A" ? "B" : "A"}${cookie.slice(at + 1)}`;
    const forged = await call(`/api/songs/${IDS.withPlace}`, { headers: { Cookie: forgedCookie } });
    expect(forged.status).toBe(401);
  });

  it("GET /api/songs/{id} with a session returns the texts, the notice and the citation", async () => {
    const call = makeCall();
    const { cookie } = await sessionPair();
    const response = await call(`/api/songs/${IDS.withPlace}`, { headers: { Cookie: cookie } });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    const song = await response.json<SongDetail>();
    expect(song).toMatchObject({
      id: IDS.withPlace, titlos: "Αβγό της δοκιμής", place_code: "P001", stichoe: LYRIC,
      perigraphe: TEXTS.description, scholia: TEXTS.scholio, pege: TEXTS.source, bibliographia: TEXTS.bibliography,
      pege_echou: `https://www.youtube.com/watch?v=${TEXTS.youtubeId}`, glossa: "ελληνικά",
    });
    expect(song.place).toMatchObject({ code: "P001", topos: "Χωριό Α", palaia_onomasia: "Παλιό Α", lon: 22.5 });
    expect(song.notice).toBe(
      "© Ταξίδι στην παράδοση, 2026. Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993).",
    );
    expect(song.citation).toBe(`«Αβγό της δοκιμής». Ταξίδι στην παράδοση, 2026. http://localhost:8787/#${IDS.withPlace}`);
    expect(song).not.toHaveProperty("kodikos");

    const without = await call(`/api/songs/${IDS.withoutPlace}`, { headers: { Cookie: cookie } });
    expect((await without.json<SongDetail>()).place).toBeNull();
  });

  it("returns 429 with Retry-After after the limit", async () => {
    const ip = fakeLimiter(20);
    const session = fakeLimiter(20);
    const call = makeCall({ limiters: () => ({ api: fakeLimiter(1000), ip, session }) });
    const { cookie, sid } = await sessionPair();
    const get = (from: string) => call(`/api/songs/${IDS.withPlace}`, { headers: { Cookie: cookie, "CF-Connecting-IP": from } });
    for (let i = 0; i < 20; i++) {
      const response = await get(IP);
      expect(response.status).toBe(200);
      await response.arrayBuffer();
    }
    const over = await get(IP);
    expect(over.status).toBe(429);
    expect(over.headers.get("Retry-After")).toBe("60");
    expect(await over.json()).toEqual({ error: "limit" });
    expect((await get("198.51.100.2")).status).toBe(429); // same session from another address
    expect([...ip.calls.keys()].sort()).toEqual(["198.51.100.2", IP]);
    expect([...session.calls.keys()]).toEqual([sid]);
  });

  it("unknown or malformed id returns 404", async () => {
    const call = makeCall();
    const { cookie } = await sessionPair();
    for (const id of ["zzzzzzzzzzz9", "short", `${IDS.withPlace}x`, "aaaaaaaaaa%27", `${IDS.withPlace}/more`]) {
      const response = await call(`/api/songs/${id}`, { headers: { Cookie: cookie } });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
  });
});
