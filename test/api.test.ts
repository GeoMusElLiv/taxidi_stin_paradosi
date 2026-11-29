import { createExecutionContext, env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createHandler, defaultDeps } from "../src/index";
import type { PlaceSummary, SongSummary } from "../src/songs";
import { fakeLimiter } from "./fakes";
import { IDS, SECRET_TEXTS } from "./seed";

const SUMMARY_KEYS = ["choros", "id", "kategoria", "place_code", "rythmos", "titlos"];

describe("GET /api/songs", () => {
  it("lists the six summary fields only, with the places in use", async () => {
    const response = await exports.default.fetch("http://example.com/api/songs");
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=300");
    const text = await response.text();
    for (const secret of SECRET_TEXTS) expect(text).not.toContain(secret);
    const body = JSON.parse(text) as { songs: SongSummary[]; places: PlaceSummary[] };
    expect(body.songs).toHaveLength(3);
    for (const song of body.songs) expect(Object.keys(song).sort()).toEqual(SUMMARY_KEYS);
    expect(body.places.map((place) => place.code)).toEqual(["P001"]);
    expect(body.places[0]).toMatchObject({ topos: "Χωριό Α", palaia_onomasia: "Παλιό Α", lon: 22.5, lat: 40.5 });
    expect(body.songs.find((song) => song.id === IDS.withoutPlace)).toMatchObject({ place_code: null });
  });
});

describe("GET /api/config", () => {
  it("gives the Turnstile site key", async () => {
    const response = await exports.default.fetch("http://example.com/api/config");
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(await response.json()).toEqual({ turnstileSiteKey: "1x00000000000000000000BB" });
  });
});

describe("API limit", () => {
  it("answers the 31st call from one IP with 429 and Retry-After: 60, other IPs still pass", async () => {
    const api = fakeLimiter(30);
    const handle = createHandler({
      ...defaultDeps,
      limiters: () => ({ api, ip: fakeLimiter(1000), session: fakeLimiter(1000) }),
    });
    const call = async (ip: string) => {
      const request = new Request("http://example.com/api/songs", { headers: { "CF-Connecting-IP": ip } });
      return handle(request, env, createExecutionContext());
    };
    for (let i = 0; i < 30; i++) {
      const response = await call("203.0.113.7");
      expect(response.status).toBe(200);
      await response.arrayBuffer();
    }
    const over = await call("203.0.113.7");
    expect(over.status).toBe(429);
    expect(over.headers.get("Retry-After")).toBe("60");
    expect(await over.json()).toEqual({ error: "limit" });
    expect([...api.calls.keys()]).toEqual(["203.0.113.7"]);
    expect((await call("198.51.100.2")).status).toBe(200);
  });

  it("counts the addresses of one IPv6 /64 network together", async () => {
    const api = fakeLimiter(30);
    const handle = createHandler({
      ...defaultDeps,
      limiters: () => ({ api, ip: fakeLimiter(1000), session: fakeLimiter(1000) }),
    });
    const call = async (ip: string) =>
      handle(new Request("http://example.com/api/songs", { headers: { "CF-Connecting-IP": ip } }), env, createExecutionContext());
    for (let i = 1; i <= 30; i++) {
      const response = await call(`2001:db8:1:2::${i.toString(16)}`);
      expect(response.status).toBe(200);
      await response.arrayBuffer();
    }
    expect((await call("2001:db8:1:2:ffff:ffff:ffff:ffff")).status).toBe(429);
    expect([...api.calls.keys()]).toEqual(["2001:db8:1:2::/64"]);
  });
});
