import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  adminConfigured,
  createSessionToken,
  verifySessionToken,
} from "./admin-session";
import { json } from "./request-guards";

// Every admin page and admin route handler calls one of the require* helpers
// below, close to the data. proxy.ts also blocks these paths, but it is a first
// line only: each handler re-checks the session itself.

const digest = (value: string) => createHash("sha256").update(value).digest();

// Hashing both sides gives timingSafeEqual equal-length buffers, so the check
// takes the same time however much of the password matched.
export function passwordMatches(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}

export { adminConfigured };

function cookieFromHeader(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

// For route handlers: returns a 401 response when not logged in, otherwise null.
export async function requireAdminApi(request: Request): Promise<Response | null> {
  const token = cookieFromHeader(request.headers.get("cookie"), ADMIN_COOKIE);
  if (await verifySessionToken(token)) return null;
  return json({ error: "Unauthorized." }, 401);
}

// For server components: sends anyone who is not logged in to the login page.
export async function requireAdminPage(): Promise<void> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!(await verifySessionToken(token))) redirect("/admin/login");
}

function cookieAttributes(maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export async function sessionSetCookie(): Promise<string | null> {
  const token = await createSessionToken();
  return token ? `${ADMIN_COOKIE}=${token}; ${cookieAttributes(SESSION_MAX_AGE_SECONDS)}` : null;
}

export function sessionClearCookie(): string {
  return `${ADMIN_COOKIE}=; ${cookieAttributes(0)}`;
}
