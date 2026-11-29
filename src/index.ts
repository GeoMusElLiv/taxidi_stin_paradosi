import { apiError, json } from "./http";
import { allowed, type Limiter } from "./limits";
import { listSongs } from "./songs";

/** What the handler takes from outside, so tests can pass fakes. */
export type Deps = {
  limiters(env: Env): { api: Limiter; ip: Limiter; session: Limiter };
};

export const defaultDeps: Deps = {
  limiters: (env) => ({ api: env.API_LIMITER, ip: env.IP_LIMITER, session: env.SESSION_LIMITER }),
};

const tooMany = (): Response => apiError(429, "limit", { "Retry-After": "60" });

function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "local";
}

export function createHandler(deps: Deps) {
  return async (request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    const ip = clientIp(request);
    const limiters = deps.limiters(env);

    if (request.method === "GET" && (url.pathname === "/api/songs" || url.pathname === "/api/config")) {
      if (!(await allowed([[limiters.api, ip]]))) return tooMany();
      if (url.pathname === "/api/config") return json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY });
      return json(await listSongs(env.DB), { headers: { "Cache-Control": "private, max-age=300" } });
    }
    return apiError(404, "not_found");
  };
}

export default { fetch: createHandler(defaultDeps) } satisfies ExportedHandler<Env>;
