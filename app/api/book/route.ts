import { randomBytes } from "node:crypto";
import {
  MAX_BODY_CHARS,
  SLOT_DURATION_MINUTES,
  checkSecret,
  freeSlots,
  json,
  parseDate,
  parseName,
  parseTime,
} from "../../../lib/booking";

// POST /api/book  { name, date: "YYYY-MM-DD", time: "HH:MM" }
// Header: x-api-secret must equal BOOKING_SECRET. Nothing is stored: the booking
// is only logged, so a booked slot still shows as free in /api/availability.
export async function POST(request: Request) {
  const denied = checkSecret(request);
  if (denied) return denied;

  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return json({ error: "Request body is too large." }, 400);
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Send a JSON body with name, date and time." }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ error: "Send a JSON object with name, date and time." }, 400);
  }

  const fields = body as Record<string, unknown>;
  const name = parseName(fields.name);
  if (!name) return json({ error: "name must be 1 to 100 characters." }, 400);

  const date = parseDate(fields.date);
  if (!date) return json({ error: "date must be a real date as YYYY-MM-DD." }, 400);

  const time = parseTime(fields.time);
  if (!time) return json({ error: "time must be 24-hour HH:MM, for example 09:30." }, 400);

  if (!freeSlots(date).includes(time)) {
    return json({ error: "That time is not available on that date. Check /api/availability." }, 400);
  }

  const id = `PSD-${randomBytes(3).toString("hex").toUpperCase()}`;
  // Logged as an object so Node escapes the values; the name is fictional data.
  console.log("Booking confirmed", { id, name, date, time });

  return json({ confirmation: { id, name, date, time, durationMinutes: SLOT_DURATION_MINUTES } });
}
