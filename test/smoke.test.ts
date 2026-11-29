import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("smoke", () => {
  it("unknown API path returns a JSON 404 that search engines must not index", async () => {
    const response = await exports.default.fetch("http://example.com/api/nothing");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it("robots.txt allows search, refuses AI training and the API", async () => {
    const response = await exports.default.fetch("http://example.com/robots.txt");
    expect(response.status).toBe(200);
    expect((await response.text()).trim().split(/\r?\n/)).toEqual([
      "User-agent: *",
      "Content-Signal: search=yes, ai-train=no",
      "Disallow: /api/",
    ]);
  });
});
