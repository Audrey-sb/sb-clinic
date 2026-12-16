// Slot maths for the booking app, in Sydney time.
//
// Pure module: no imports, no database, no env. Plain `node` can run it
// (scripts/check-pure.mjs), so keep it free of relative imports and of
// TypeScript-only syntax such as enums.
//
// generateSlots() is the single source of truth. The slots endpoint uses it to
// list free times, and the booking endpoint uses it again to validate the time
// a client asks for, so the server never trusts a time just because the
// browser showed it.

export const CLINIC_TIME_ZONE = "Australia/Sydney";
export const SLOT_STEP_MINUTES = 15;
export const MAX_DAYS_AHEAD = 90;

export type DayHours = { openMinutes: number; closeMinutes: number };
// Keyed by weekday (0 = Sunday ... 6 = Saturday). A missing key means closed.
export type HoursByWeekday = Partial<Record<number, DayHours>>;
export type BusyRange = { start: Date; end: Date };
export type Slot = { time: string; start: Date; end: Date };

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CLINIC_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function localParts(ms: number) {
  const parts = formatter.formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

// Sydney's offset from UTC, in milliseconds, at the given instant.
function offsetMs(ms: number): number {
  const p = localParts(ms);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function minutesToTime(minutes: number): string {
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

// "HH:MM" (24-hour) to minutes since midnight, or null if it is not that shape.
export function parseTime(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

// A real calendar date written YYYY-MM-DD, or null.
export function parseDate(value: unknown): { year: number; month: number; day: number } | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  const real =
    check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  return real ? { year, month, day } : null;
}

export function weekdayOf(day: { year: number; month: number; day: number }): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
}

// The instant at which a Sydney wall clock reads this date and time. Returns
// null for a time that does not exist (the hour skipped when daylight saving starts).
export function zonedToUtc(year: number, month: number, day: number, minutes: number): Date | null {
  const wanted = Date.UTC(year, month - 1, day, 0, minutes);
  // Two passes settle the offset even right next to a daylight saving change.
  let utc = wanted - offsetMs(wanted);
  utc = wanted - offsetMs(utc);
  const p = localParts(utc);
  const ok =
    p.year === year &&
    p.month === month &&
    p.day === day &&
    p.hour * 60 + p.minute === minutes;
  return ok ? new Date(utc) : null;
}

// What a Sydney wall clock reads at this instant.
export function toLocalDateTime(instant: Date): { date: string; time: string } {
  const p = localParts(instant.getTime());
  return {
    date: `${String(p.year).padStart(4, "0")}-${pad2(p.month)}-${pad2(p.day)}`,
    time: `${pad2(p.hour)}:${pad2(p.minute)}`,
  };
}

// Today's date in Sydney, YYYY-MM-DD.
export function todayInClinic(now: Date = new Date()): string {
  return toLocalDateTime(now).date;
}

// The [start, end) instants covering one Sydney calendar day, for database queries.
export function dayBoundsUtc(date: string): { start: Date; end: Date } | null {
  const day = parseDate(date);
  if (!day) return null;
  const next = new Date(Date.UTC(day.year, day.month - 1, day.day + 1));
  const start = zonedToUtc(day.year, day.month, day.day, 0);
  const end = zonedToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0);
  return start && end ? { start, end } : null;
}

export function generateSlots(input: {
  date: string;
  durationMinutes: number;
  hoursByWeekday: HoursByWeekday;
  busy: BusyRange[];
  now?: Date;
}): Slot[] {
  const day = parseDate(input.date);
  if (!day) return [];
  const hours = input.hoursByWeekday[weekdayOf(day)];
  if (!hours) return [];

  const now = (input.now ?? new Date()).getTime();
  const horizon = now + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000;
  const slots: Slot[] = [];

  for (
    let minutes = hours.openMinutes;
    minutes + input.durationMinutes <= hours.closeMinutes;
    minutes += SLOT_STEP_MINUTES
  ) {
    const start = zonedToUtc(day.year, day.month, day.day, minutes);
    if (!start) continue;
    const end = new Date(start.getTime() + input.durationMinutes * 60_000);

    if (start.getTime() <= now) continue; // in the past
    if (start.getTime() > horizon) continue; // too far ahead
    if (input.busy.some((b) => start < b.end && end > b.start)) continue; // taken

    slots.push({ time: minutesToTime(minutes), start, end });
  }
  return slots;
}
