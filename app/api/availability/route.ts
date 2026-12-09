import { checkSecret, freeSlots, json, parseDate } from "../../../lib/booking";

// GET /api/availability?date=YYYY-MM-DD
// Header: x-api-secret must equal BOOKING_SECRET. Returns mock free slots.
export async function GET(request: Request) {
  const denied = checkSecret(request);
  if (denied) return denied;

  const date = parseDate(new URL(request.url).searchParams.get("date"));
  if (!date) {
    return json({ error: "Provide a valid date as ?date=YYYY-MM-DD." }, 400);
  }

  return json({ date, slots: freeSlots(date) });
}
