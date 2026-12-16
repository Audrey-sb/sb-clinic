import "server-only";
import { DatabaseNotConfiguredError } from "./db";

// Small helpers shared by the booking and admin route handlers. The same-origin
// and rate-limit ideas are copied from app/api/chat/route.ts (which is left as
// it is).

export function json(body: object, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

// Blocks other websites from calling an endpoint from a visitor's browser.
// Requests with no Origin header (curl, servers) pass; the rate limit and, for
// admin routes, the session cookie cover them.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Best-effort limit per key (usually the client IP). The counts live in one
// server instance's memory, so on serverless this is a speed bump, not a
// guarantee. Add a Vercel Firewall rate-limit rule for real protection.
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function isLimited(key: string): boolean {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    const limited = recent.length >= max;
    if (!limited) recent.push(now);
    hits.set(key, recent);

    if (hits.size > 1000) {
      for (const [k, times] of hits) {
        if (times.every((t) => now - t >= windowMs)) hits.delete(k);
      }
    }
    return limited;
  };
}

type JsonBody = { ok: true; body: unknown } | { ok: false; response: Response };

// Reads a small JSON request body. Rejects a wrong content type (415), an
// oversized body (413) and malformed JSON (400).
export async function readJsonBody(request: Request, maxChars: number): Promise<JsonBody> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) {
    return { ok: false, response: json({ error: "Send the request as JSON." }, 415) };
  }
  const text = await request.text();
  if (text.length > maxChars) {
    return { ok: false, response: json({ error: "That request is too large." }, 413) };
  }
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: json({ error: "Invalid request." }, 400) };
  }
}

// Turns an unexpected failure into a safe response. Logs the error type and
// Postgres code only: never the query, the connection string or patient details.
export function serverError(error: unknown): Response {
  if (error instanceof DatabaseNotConfiguredError) {
    console.error("Booking unavailable: DATABASE_URL is not set.");
    return json({ error: "Online booking isn't available right now. Please call the clinic." }, 503);
  }
  const code = (error as { code?: string } | null)?.code;
  console.error("Booking route error:", error instanceof Error ? error.name : "unknown", code ?? "");
  return json({ error: "Something went wrong. Please try again, or call the clinic." }, 500);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
