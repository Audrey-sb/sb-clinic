import "server-only";
import { randomBytes } from "node:crypto";
import { getDb } from "./db";
import {
  MAX_DAYS_AHEAD,
  dayBoundsUtc,
  generateSlots,
  parseDate,
  toLocalDateTime,
  weekdayOf,
  zonedToUtc,
  parseTime,
  type BusyRange,
  type HoursByWeekday,
  type Slot,
} from "./slots";

// Every database query for the booking app lives here, all parameterised.
//
// Double booking is prevented by the database itself: the bookings table has an
// exclusion constraint (db/schema.sql), so when two requests race for the same
// time the second INSERT or UPDATE fails with error 23P01 and we report
// "taken". The slot checks below are for good error messages and the slot list;
// the constraint is what guarantees correctness.

export type Service = {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
};
export type Dentist = { id: number; name: string; role: string; bio: string; serviceIds: number[] };
export type BookingStatus = "pending" | "confirmed" | "cancelled";
export const BOOKING_STATUSES: BookingStatus[] = ["pending", "confirmed", "cancelled"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

// ---- Catalogue -------------------------------------------------------------

export async function getCatalog(): Promise<{ services: Service[]; dentists: Dentist[] }> {
  const sql = getDb();
  const services = await sql<Service[]>`
    SELECT id, name, description,
           duration_minutes AS "durationMinutes", price_cents AS "priceCents"
    FROM services ORDER BY id`;
  const dentistRows = await sql<{ id: number; name: string; role: string; bio: string }[]>`
    SELECT id, name, role, bio FROM dentists ORDER BY id`;
  const links = await sql<{ dentist_id: number; service_id: number }[]>`
    SELECT dentist_id, service_id FROM dentist_services`;

  const dentists = dentistRows.map((d) => ({
    ...d,
    serviceIds: links.filter((l) => l.dentist_id === d.id).map((l) => l.service_id),
  }));
  return { services, dentists };
}

async function getHoursByWeekday(): Promise<HoursByWeekday> {
  const rows = await getDb()<{ weekday: number; open_time: string; close_time: string }[]>`
    SELECT weekday, open_time::text AS open_time, close_time::text AS close_time FROM opening_hours`;
  const hours: HoursByWeekday = {};
  for (const row of rows) {
    const open = parseTime(row.open_time.slice(0, 5));
    const close = parseTime(row.close_time.slice(0, 5));
    if (open !== null && close !== null) hours[row.weekday] = { openMinutes: open, closeMinutes: close };
  }
  return hours;
}

// ---- Slots -----------------------------------------------------------------

type SlotContext = {
  service: Service;
  hoursByWeekday: HoursByWeekday;
  busy: BusyRange[];
};

// Loads what slot maths needs for one dentist, service and day. Returns null if
// the service or dentist does not exist or the dentist does not offer it.
async function loadSlotContext(input: {
  serviceId: number;
  dentistId: number;
  date: string;
  excludeBookingId?: string;
}): Promise<SlotContext | null> {
  const sql = getDb();
  const bounds = dayBoundsUtc(input.date);
  if (!bounds) return null;

  const [service] = await sql<Service[]>`
    SELECT s.id, s.name, s.description,
           s.duration_minutes AS "durationMinutes", s.price_cents AS "priceCents"
    FROM services s
    JOIN dentist_services ds ON ds.service_id = s.id
    WHERE s.id = ${input.serviceId} AND ds.dentist_id = ${input.dentistId}`;
  if (!service) return null;

  // Only the time ranges are selected here, never anything about the patient.
  const busyRows = await sql<{ starts_at: Date; ends_at: Date }[]>`
    SELECT starts_at, ends_at FROM bookings
    WHERE dentist_id = ${input.dentistId}
      AND status <> 'cancelled'
      AND starts_at < ${bounds.end} AND ends_at > ${bounds.start}
      ${input.excludeBookingId ? sql`AND id <> ${input.excludeBookingId}` : sql``}`;

  return {
    service,
    hoursByWeekday: await getHoursByWeekday(),
    busy: busyRows.map((r) => ({ start: r.starts_at, end: r.ends_at })),
  };
}

export async function getFreeSlotTimes(input: {
  serviceId: number;
  dentistId: number;
  date: string;
  excludeBookingId?: string;
}): Promise<string[] | null> {
  const ctx = await loadSlotContext(input);
  if (!ctx) return null;
  return generateSlots({
    date: input.date,
    durationMinutes: ctx.service.durationMinutes,
    hoursByWeekday: ctx.hoursByWeekday,
    busy: ctx.busy,
  }).map((s) => s.time);
}

export type SlotFailure = "not_offered" | "closed" | "past" | "too_far" | "outside_hours" | "taken";

export const SLOT_FAILURE_MESSAGES: Record<SlotFailure, { status: number; message: string }> = {
  not_offered: { status: 400, message: "That dentist doesn't offer that service." },
  closed: { status: 400, message: "The clinic is closed on that day." },
  past: { status: 400, message: "That time has already passed." },
  too_far: { status: 400, message: `Bookings open up to ${MAX_DAYS_AHEAD} days ahead.` },
  outside_hours: { status: 400, message: "That time is outside our opening hours." },
  taken: { status: 409, message: "Sorry, that time was just taken. Please choose another." },
};

// Finds the requested slot among the genuinely free ones, or explains why not.
async function resolveSlot(input: {
  serviceId: number;
  dentistId: number;
  date: string;
  time: string;
  excludeBookingId?: string;
}): Promise<{ ok: true; slot: Slot; service: Service } | { ok: false; failure: SlotFailure }> {
  const ctx = await loadSlotContext(input);
  if (!ctx) return { ok: false, failure: "not_offered" };

  const base = { date: input.date, durationMinutes: ctx.service.durationMinutes, hoursByWeekday: ctx.hoursByWeekday };
  const free = generateSlots({ ...base, busy: ctx.busy }).find((s) => s.time === input.time);
  if (free) return { ok: true, slot: free, service: ctx.service };

  // Not free. Work out whether it is taken or simply not a valid time.
  if (generateSlots({ ...base, busy: [] }).some((s) => s.time === input.time)) {
    return { ok: false, failure: "taken" };
  }
  const day = parseDate(input.date);
  const minutes = parseTime(input.time);
  if (!day || minutes === null || !ctx.hoursByWeekday[weekdayOf(day)]) return { ok: false, failure: "closed" };
  const start = zonedToUtc(day.year, day.month, day.day, minutes);
  const now = Date.now();
  if (start && start.getTime() <= now) return { ok: false, failure: "past" };
  if (start && start.getTime() > now + MAX_DAYS_AHEAD * 86_400_000) return { ok: false, failure: "too_far" };
  return { ok: false, failure: "outside_hours" };
}

// ---- Create ----------------------------------------------------------------

export type CreatedBooking = {
  reference: string;
  status: BookingStatus;
  service: string;
  dentist: string;
  date: string;
  time: string;
  durationMinutes: number;
};

// Letters and digits without I, L, O or U, so a reference is easy to read out.
const REFERENCE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function makeReference(): string {
  const bytes = randomBytes(8);
  let code = "";
  for (const byte of bytes) code += REFERENCE_ALPHABET[byte % 32];
  return `PSD-${code}`;
}

type PgError = { code?: string; constraint_name?: string };
const pgCode = (error: unknown) => (error as PgError | null)?.code;

export async function createBooking(input: {
  serviceId: number;
  dentistId: number;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
}): Promise<{ ok: true; booking: CreatedBooking } | { ok: false; failure: SlotFailure }> {
  const resolved = await resolveSlot(input);
  if (!resolved.ok) return resolved;
  const { slot, service } = resolved;

  const sql = getDb();
  const [dentist] = await sql<{ name: string }[]>`SELECT name FROM dentists WHERE id = ${input.dentistId}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = makeReference();
    try {
      await sql`
        INSERT INTO bookings
          (reference, service_id, dentist_id, starts_at, ends_at, patient_name, patient_phone, patient_email)
        VALUES
          (${reference}, ${input.serviceId}, ${input.dentistId}, ${slot.start}, ${slot.end},
           ${input.name}, ${input.phone}, ${input.email})`;
      return {
        ok: true,
        booking: {
          reference,
          status: "pending",
          service: service.name,
          dentist: dentist.name,
          date: input.date,
          time: slot.time,
          durationMinutes: service.durationMinutes,
        },
      };
    } catch (error) {
      // 23P01: another booking got this dentist's time first (the race case).
      if (pgCode(error) === "23P01") return { ok: false, failure: "taken" };
      // 23505: the random reference clashed with an existing one. Try another.
      if (pgCode(error) === "23505") continue;
      throw error;
    }
  }
  throw new Error("Could not generate a unique booking reference.");
}

// ---- Admin -----------------------------------------------------------------

export type AdminBooking = {
  id: string;
  reference: string;
  status: BookingStatus;
  date: string;
  time: string;
  durationMinutes: number;
  serviceId: number;
  service: string;
  dentistId: number;
  dentist: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
};

type BookingRow = {
  id: string;
  reference: string;
  status: BookingStatus;
  starts_at: Date;
  ends_at: Date;
  service_id: number;
  service: string;
  dentist_id: number;
  dentist: string;
  patient_name: string;
  patient_phone: string;
  patient_email: string;
};

function toAdminBooking(row: BookingRow): AdminBooking {
  const local = toLocalDateTime(row.starts_at);
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    date: local.date,
    time: local.time,
    durationMinutes: Math.round((row.ends_at.getTime() - row.starts_at.getTime()) / 60_000),
    serviceId: row.service_id,
    service: row.service,
    dentistId: row.dentist_id,
    dentist: row.dentist,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    patientEmail: row.patient_email,
  };
}

export async function listBookings(filter: {
  date: string;
  dentistId?: number;
  status?: BookingStatus;
}): Promise<AdminBooking[]> {
  const bounds = dayBoundsUtc(filter.date);
  if (!bounds) return [];
  const sql = getDb();
  const rows = await sql<BookingRow[]>`
    SELECT b.id, b.reference, b.status, b.starts_at, b.ends_at,
           b.service_id, s.name AS service, b.dentist_id, d.name AS dentist,
           b.patient_name, b.patient_phone, b.patient_email
    FROM bookings b
    JOIN services s ON s.id = b.service_id
    JOIN dentists d ON d.id = b.dentist_id
    WHERE b.starts_at >= ${bounds.start} AND b.starts_at < ${bounds.end}
      ${filter.dentistId ? sql`AND b.dentist_id = ${filter.dentistId}` : sql``}
      ${filter.status ? sql`AND b.status = ${filter.status}` : sql``}
    ORDER BY b.starts_at, d.name`;
  return rows.map(toAdminBooking);
}

export async function listDentistNames(): Promise<{ id: number; name: string }[]> {
  return getDb()<{ id: number; name: string }[]>`SELECT id, name FROM dentists ORDER BY id`;
}

async function getBookingRow(id: string) {
  const [row] = await getDb()<{ id: string; status: BookingStatus; service_id: number; dentist_id: number }[]>`
    SELECT id, status, service_id, dentist_id FROM bookings WHERE id = ${id}`;
  return row;
}

export type ChangeResult =
  | { ok: true; booking: AdminBooking }
  | { ok: false; error: "not_found" | "bad_state" | SlotFailure };

async function loadAdminBooking(id: string): Promise<AdminBooking | null> {
  const [row] = await getDb()<BookingRow[]>`
    SELECT b.id, b.reference, b.status, b.starts_at, b.ends_at,
           b.service_id, s.name AS service, b.dentist_id, d.name AS dentist,
           b.patient_name, b.patient_phone, b.patient_email
    FROM bookings b
    JOIN services s ON s.id = b.service_id
    JOIN dentists d ON d.id = b.dentist_id
    WHERE b.id = ${id}`;
  return row ? toAdminBooking(row) : null;
}

// pending -> confirmed
export async function confirmBooking(id: string): Promise<ChangeResult> {
  const updated = await getDb()`
    UPDATE bookings SET status = 'confirmed', updated_at = now()
    WHERE id = ${id} AND status = 'pending' RETURNING id`;
  if (updated.length === 0) return { ok: false, error: (await getBookingRow(id)) ? "bad_state" : "not_found" };
  return { ok: true, booking: (await loadAdminBooking(id))! };
}

// pending or confirmed -> cancelled. The exclusion constraint ignores cancelled
// bookings, so the slot is free again straight away.
export async function cancelBooking(id: string): Promise<ChangeResult> {
  const updated = await getDb()`
    UPDATE bookings SET status = 'cancelled', updated_at = now()
    WHERE id = ${id} AND status <> 'cancelled' RETURNING id`;
  if (updated.length === 0) return { ok: false, error: (await getBookingRow(id)) ? "bad_state" : "not_found" };
  return { ok: true, booking: (await loadAdminBooking(id))! };
}

// Moves a pending or confirmed booking to another free slot with the same
// dentist and service. The status is kept.
export async function rescheduleBooking(id: string, date: string, time: string): Promise<ChangeResult> {
  const current = await getBookingRow(id);
  if (!current) return { ok: false, error: "not_found" };
  if (current.status === "cancelled") return { ok: false, error: "bad_state" };

  const resolved = await resolveSlot({
    serviceId: current.service_id,
    dentistId: current.dentist_id,
    date,
    time,
    excludeBookingId: id,
  });
  if (!resolved.ok) return { ok: false, error: resolved.failure };

  try {
    const updated = await getDb()`
      UPDATE bookings
      SET starts_at = ${resolved.slot.start}, ends_at = ${resolved.slot.end}, updated_at = now()
      WHERE id = ${id} AND status <> 'cancelled' RETURNING id`;
    if (updated.length === 0) return { ok: false, error: "bad_state" };
  } catch (error) {
    if (pgCode(error) === "23P01") return { ok: false, error: "taken" };
    throw error;
  }
  return { ok: true, booking: (await loadAdminBooking(id))! };
}

// Free slots for rescheduling an existing booking (its own current slot counts as free).
export async function getRescheduleSlotTimes(id: string, date: string): Promise<string[] | null> {
  const current = await getBookingRow(id);
  if (!current) return null;
  return getFreeSlotTimes({
    serviceId: current.service_id,
    dentistId: current.dentist_id,
    date,
    excludeBookingId: id,
  });
}
