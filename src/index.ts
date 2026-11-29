import { apiError } from "./http";

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return apiError(404, "not_found");
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
