export type ApiErrorCode = "session" | "turnstile" | "limit" | "not_found" | "bad_request";

const API_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

/** JSON response with the headers every API answer carries. */
export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(API_HEADERS)) headers.set(name, value);
  return new Response(JSON.stringify(data), { ...init, headers });
}

/** 204 without a body, with the same robots and sniffing headers. */
export function noContent(headers: HeadersInit = {}): Response {
  const all = new Headers(headers);
  all.set("X-Robots-Tag", API_HEADERS["X-Robots-Tag"]);
  all.set("X-Content-Type-Options", API_HEADERS["X-Content-Type-Options"]);
  return new Response(null, { status: 204, headers: all });
}

/** API error with a fixed error code, e.g. `{"error":"not_found"}`. */
export function apiError(status: number, error: ApiErrorCode, headers?: HeadersInit): Response {
  return json({ error }, { status, headers });
}
