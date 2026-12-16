import { SLOT_FAILURE_MESSAGES, createBooking } from "../../../lib/booking-service";
import {
  clientIp,
  createRateLimiter,
  isPlainObject,
  isSameOrigin,
  json,
  readJsonBody,
  serverError,
} from "../../../lib/request-guards";
import { parseDate, parseTime } from "../../../lib/slots";
import { parseEmail, parseId, parseName, parsePhone } from "../../../lib/validation";

// POST /api/bookings
// { serviceId, dentistId, date: "YYYY-MM-DD", time: "HH:MM", name, phone, email }
//
// Public. The response describes only the booking just made, so one patient can
// never see another's details. There is deliberately no endpoint to list or look
// up bookings from the public side.
//
// Order of checks: origin, rate limit, body, shape, field validation, then the
// slot itself. The database has the final say on double booking (see
// lib/booking-service.ts), which covers two patients booking at the same moment.

const MAX_BODY_CHARS = 5_000;
const isLimited = createRateLimiter(5, 60_000);

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden." }, 403);
  if (isLimited(clientIp(request))) {
    return json({ error: "Too many booking attempts. Please wait a minute and try again." }, 429);
  }

  const parsed = await readJsonBody(request, MAX_BODY_CHARS);
  if (!parsed.ok) return parsed.response;
  if (!isPlainObject(parsed.body)) return json({ error: "Send a JSON object." }, 400);
  const fields = parsed.body;

  const serviceId = parseId(fields.serviceId);
  const dentistId = parseId(fields.dentistId);
  if (!serviceId) return json({ error: "Choose a service." }, 400);
  if (!dentistId) return json({ error: "Choose a dentist." }, 400);

  const date = typeof fields.date === "string" && parseDate(fields.date) ? fields.date : null;
  if (!date) return json({ error: "Choose a valid date." }, 400);
  const time = typeof fields.time === "string" && parseTime(fields.time) !== null ? fields.time : null;
  if (!time) return json({ error: "Choose a valid time." }, 400);

  const name = parseName(fields.name);
  if (!name) return json({ error: "Enter your name (up to 100 characters)." }, 400);
  const phone = parsePhone(fields.phone);
  if (!phone) {
    return json({ error: "Enter a valid phone number, for example 0412 345 678 or +61 412 345 678." }, 400);
  }
  const email = parseEmail(fields.email);
  if (!email) return json({ error: "Enter a valid email address." }, 400);

  try {
    const result = await createBooking({ serviceId, dentistId, date, time, name, phone, email });
    if (!result.ok) {
      const { status, message } = SLOT_FAILURE_MESSAGES[result.failure];
      return json({ error: message }, status);
    }
    return json({ booking: result.booking }, 201);
  } catch (error) {
    return serverError(error);
  }
}
