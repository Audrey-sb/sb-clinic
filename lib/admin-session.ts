// Signed admin session cookie, using Web Crypto only so the same code runs in
// proxy.ts and in route handlers. No session library, no stored sessions.
//
// Cookie value:  v1.<expiry unix seconds>.<HMAC-SHA256 hex of "v1.<expiry>">
// keyed with SESSION_SECRET. Changing SESSION_SECRET signs everyone out.

export const ADMIN_COOKIE = "psd_admin";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
const MIN_SECRET_CHARS = 32;

const encoder = new TextEncoder();

// The admin area is locked for everyone unless both secrets are configured.
export function adminConfigured(): boolean {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  return Boolean(password) && Boolean(secret) && (secret as string).length >= MIN_SECRET_CHARS;
}

async function hmacKey(usage: "sign" | "verify"): Promise<CryptoKey | null> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_CHARS) return null;
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^(?:[0-9a-f]{2})+$/.test(hex)) return null;
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export async function createSessionToken(): Promise<string | null> {
  const key = await hmacKey("sign");
  if (!key) return null;
  const expiry = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `v1.${expiry}`;
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toHex(signature)}`;
}

// True only for an unexpired token signed with the current SESSION_SECRET.
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !/^\d{1,12}$/.test(parts[1])) return false;
  if (Number(parts[1]) <= Math.floor(Date.now() / 1000)) return false;

  const signature = fromHex(parts[2]);
  const key = await hmacKey("verify");
  if (!signature || !key) return false;
  // subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", key, signature, encoder.encode(`${parts[0]}.${parts[1]}`));
}
