import { apiError, json, noContent } from "./http";
import { allowed, limitKey, type Limiter } from "./limits";
import { issueSession, readSession, verifyTurnstile } from "./session";
import { getSong, listSongs } from "./songs";

/** What the handler takes from outside, so tests can pass fakes. */
export type Deps = {
  now(): number;
  verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean>;
  limiters(env: Env): { api: Limiter; ip: Limiter; session: Limiter };
};

export const defaultDeps: Deps = {
  now: () => Date.now(),
  verifyTurnstile: (secret, token, ip) => verifyTurnstile(secret, token, ip),
  limiters: (env) => ({ api: env.API_LIMITER, ip: env.IP_LIMITER, session: env.SESSION_LIMITER }),
};

const SONG_PATH = /^\/api\/songs\/([^/]+)$/;
const MAX_TOKEN_LENGTH = 2048; // the longest token Turnstile issues

const tooMany = (): Response => apiError(429, "limit", { "Retry-After": "60" });

function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "local";
}

async function readToken(request: Request): Promise<string | null> {
  try {
    const body: unknown = await request.json();
    const token = typeof body === "object" && body !== null ? (body as { token?: unknown }).token : undefined;
    return typeof token === "string" && token.length > 0 && token.length <= MAX_TOKEN_LENGTH ? token : null;
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps) {
  return async (request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    const ip = clientIp(request); // the full address goes to Turnstile
    const ipKey = limitKey(ip); // the limits count an IPv6 address by its /64
    const limiters = deps.limiters(env);

    if (request.method === "GET" && (url.pathname === "/api/songs" || url.pathname === "/api/config")) {
      if (!(await allowed([[limiters.api, ipKey]]))) return tooMany();
      if (url.pathname === "/api/config") return json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY });
      return json(await listSongs(env.DB), { headers: { "Cache-Control": "private, max-age=300" } });
    }

    if (request.method === "POST" && url.pathname === "/api/session") {
      if (!(await allowed([[limiters.api, ipKey]]))) return tooMany();
      const token = await readToken(request);
      if (token === null) return apiError(400, "bad_request");
      if (!(await deps.verifyTurnstile(env.TURNSTILE_SECRET, token, ip))) return apiError(403, "turnstile");
      const { cookie } = await issueSession(env.SESSION_KEY, deps.now());
      return noContent({ "Set-Cookie": cookie });
    }

    const songPath = request.method === "GET" ? SONG_PATH.exec(url.pathname) : null;
    if (songPath) {
      const session = await readSession(env.SESSION_KEY, request.headers.get("Cookie"), deps.now());
      // Requests without a session count against the address too.
      const pairs: Array<[Limiter, string]> = [[limiters.ip, ipKey]];
      if (session) pairs.push([limiters.session, session.sid]);
      if (!(await allowed(pairs))) return tooMany();
      if (!session) return apiError(401, "session");
      const year = new Date(deps.now()).getUTCFullYear();
      const song = await getSong(env.DB, songPath[1], env.OWNER_NAME, year, env.SITE_URL);
      if (!song) return apiError(404, "not_found");
      return json(song, { headers: { "Cache-Control": "no-store" } });
    }

    return apiError(404, "not_found");
  };
}

export default { fetch: createHandler(defaultDeps) } satisfies ExportedHandler<Env>;
