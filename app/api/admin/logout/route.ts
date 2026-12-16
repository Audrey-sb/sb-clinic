import { requireAdminApi, sessionClearCookie } from "../../../../lib/admin-auth";
import { isSameOrigin, json } from "../../../../lib/request-guards";

// POST /api/admin/logout: clears the session cookie.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const denied = await requireAdminApi(request);
  if (denied) return denied;
  return json({ ok: true }, 200, { "Set-Cookie": sessionClearCookie() });
}
