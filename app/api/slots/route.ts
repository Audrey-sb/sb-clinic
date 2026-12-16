import { getFreeSlotTimes } from "../../../lib/booking-service";
import { clientIp, createRateLimiter, json, serverError } from "../../../lib/request-guards";
import { parseDate } from "../../../lib/slots";
import { parseId } from "../../../lib/validation";

// GET /api/slots?serviceId=1&dentistId=2&date=2026-12-21
// Public. Returns only the free start times, as "HH:MM" in Sydney time. It never
// returns anything about existing bookings or the people who made them.

const isLimited = createRateLimiter(60, 60_000);

export async function GET(request: Request) {
  if (isLimited(clientIp(request))) {
    return json({ error: "Too many requests. Please wait a minute and try again." }, 429);
  }

  const params = new URL(request.url).searchParams;
  const serviceId = parseId(params.get("serviceId"));
  const dentistId = parseId(params.get("dentistId"));
  const date = params.get("date");
  if (!serviceId || !dentistId || !parseDate(date) || !date) {
    return json({ error: "Provide serviceId, dentistId and date (YYYY-MM-DD)." }, 400);
  }

  try {
    const slots = await getFreeSlotTimes({ serviceId, dentistId, date });
    if (slots === null) return json({ error: "That dentist doesn't offer that service." }, 400);
    return json({ slots });
  } catch (error) {
    return serverError(error);
  }
}
