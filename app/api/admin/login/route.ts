import {
  adminConfigured,
  passwordMatches,
  sessionSetCookie,
} from "../../../../lib/admin-auth";
import {
  clientIp,
  createRateLimiter,
  isPlainObject,
  isSameOrigin,
  json,
  readJsonBody,
} from "../../../../lib/request-guards";

// POST /api/admin/login  { password }
// Sets the signed session cookie when the password matches ADMIN_PASSWORD.

// 5 attempts per 15 minutes per IP. Best effort (in-memory); add a Vercel
// Firewall rate-limit rule for real protection against guessing.
const isLimited = createRateLimiter(5, 15 * 60_000);

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden." }, 403);

  if (isLimited(clientIp(request))) {
    return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
  }

  if (!adminConfigured()) {
    console.error("Admin login locked: ADMIN_PASSWORD or SESSION_SECRET (32+ characters) is not set.");
    return json({ error: "Staff login isn't available right now." }, 503);
  }

  const parsed = await readJsonBody(request, 1_000);
  if (!parsed.ok) return parsed.response;
  const password = isPlainObject(parsed.body) ? parsed.body.password : undefined;

  if (typeof password !== "string" || password.length === 0 || password.length > 200 || !passwordMatches(password)) {
    return json({ error: "Incorrect password." }, 401);
  }

  const cookie = await sessionSetCookie();
  if (!cookie) return json({ error: "Staff login isn't available right now." }, 503);
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
