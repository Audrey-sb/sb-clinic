import { createHash, timingSafeEqual } from "node:crypto";

// Shared helpers for /api/availability and /api/book. All data is mock: nothing
// is stored, and "taken" slots are derived from a hash so results are stable.

const SLOT_MINUTES = 30;

// Opening hours as [open, close] in minutes since midnight, keyed by weekday
// (0 = Sunday). null means closed. Copied from app/page.tsx and
// lib/prompts/receptionist.ts; change all three together.
const HOURS: Record<number, [number, number] | null> = {
  0: null,
  1: [9 * 60, 18 * 60],
  2: [9 * 60, 18 * 60],
  3: [9 * 60, 18 * 60],
  4: [9 * 60, 18 * 60],
  5: [9 * 60, 18 * 60],
  6: [10 * 60, 16 * 60],
};

export const SLOT_DURATION_MINUTES = SLOT_MINUTES;
export const MAX_BODY_CHARS = 2_000;
const MAX_NAME_CHARS = 100;

export function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function unauthorized() {
  return json({ error: "Unauthorized." }, 401);
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

// Returns a 401 response when the x-api-secret header is missing or wrong, or
// null when the caller may continue. If BOOKING_SECRET is not configured the
// routes stay locked: without this guard a missing header and an unset variable
// would both be `undefined` and compare equal.
export function checkSecret(request: Request): Response | null {
  const expected = process.env.BOOKING_SECRET;
  if (!expected) {
    console.error("Booking API locked: BOOKING_SECRET is not set.");
    return unauthorized();
  }
  const provided = request.headers.get("x-api-secret");
  // Hash both sides so timingSafeEqual gets equal-length buffers and the
  // comparison time does not depend on how much of the secret matched.
  if (!provided || !timingSafeEqual(digest(provided), digest(expected))) {
    return unauthorized();
  }
  return null;
}

// Accepts a real calendar date written YYYY-MM-DD, otherwise returns null.
export function parseDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? value : null;
}

// Accepts 24-hour HH:MM, otherwise returns null.
export function parseTime(value: unknown): string | null {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  return value;
}

// Control characters (including newlines) become spaces and runs of whitespace
// collapse, so a name cannot break up a log line.
export function parseName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim();
  return name.length > 0 && name.length <= MAX_NAME_CHARS ? name : null;
}

function formatTime(minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

// Roughly 30% of slots are "taken", chosen by hashing the slot so the answer for
// a given date and time is always the same.
function isTaken(date: string, time: string): boolean {
  return digest(`${date}T${time}`)[0] % 10 < 3;
}

// Free slots for a valid YYYY-MM-DD date, as HH:MM strings. Empty on closed days.
export function freeSlots(date: string): string[] {
  const [year, month, day] = date.split("-").map(Number);
  const hours = HOURS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  if (!hours) return [];

  const slots: string[] = [];
  for (let start = hours[0]; start + SLOT_MINUTES <= hours[1]; start += SLOT_MINUTES) {
    const time = formatTime(start);
    if (!isTaken(date, time)) slots.push(time);
  }
  return slots;
}
