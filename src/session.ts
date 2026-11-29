const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const COOKIE = "tsp";
const MIN_KEY_LENGTH = 32;
const encoder = new TextEncoder();

/** Server-side check of a Turnstile token. Only an answer with success === true counts. */
export async function verifyTurnstile(
  secret: string,
  token: string,
  ip: string,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip !== "local") form.append("remoteip", ip);
  try {
    const response = await fetchFn(SITEVERIFY, { method: "POST", body: form });
    if (!response.ok) return false;
    const outcome = (await response.json()) as { success?: unknown };
    return outcome.success === true;
  } catch {
    return false;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array | null {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  try {
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmacKey(key: string): Promise<CryptoKey> {
  if (!key || key.length < MIN_KEY_LENGTH) throw new Error("SESSION_KEY is missing or shorter than 32 characters");
  return crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

/** A new session: random id, expiry in seconds, HMAC-SHA256 of both, in a cookie sent only to /api. */
export async function issueSession(
  key: string,
  nowMs: number,
  ttlSeconds = 7200,
): Promise<{ cookie: string; sid: string }> {
  const cryptoKey = await hmacKey(key);
  const sid = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const exp = Math.floor(nowMs / 1000) + ttlSeconds;
  const mac = toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(`${sid}.${exp}`))));
  return {
    sid,
    cookie: `${COOKIE}=${sid}.${exp}.${mac}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${ttlSeconds}`,
  };
}

/** The session of a request, or null when the cookie is absent, forged, altered or expired. */
export async function readSession(
  key: string,
  cookieHeader: string | null,
  nowMs: number,
): Promise<{ sid: string } | null> {
  const cryptoKey = await hmacKey(key);
  if (!cookieHeader) return null;
  const nowSeconds = Math.floor(nowMs / 1000);
  for (const part of cookieHeader.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name !== COOKIE) continue;
    const match = /^([A-Za-z0-9_-]{22})\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(value.join("="));
    if (!match) continue;
    const [, sid, exp, mac] = match;
    if (Number(exp) <= nowSeconds) continue;
    const signature = fromBase64Url(mac);
    if (!signature || toBase64Url(signature) !== mac) continue; // one spelling per signature
    if (await crypto.subtle.verify("HMAC", cryptoKey, signature, encoder.encode(`${sid}.${exp}`))) return { sid };
  }
  return null;
}
