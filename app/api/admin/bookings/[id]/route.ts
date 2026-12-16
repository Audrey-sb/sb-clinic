import { requireAdminApi } from "../../../../../lib/admin-auth";
import {
  SLOT_FAILURE_MESSAGES,
  cancelBooking,
  confirmBooking,
  isUuid,
  rescheduleBooking,
  type ChangeResult,
} from "../../../../../lib/booking-service";
import {
  isPlainObject,
  isSameOrigin,
  json,
  readJsonBody,
  serverError,
} from "../../../../../lib/request-guards";
import { parseDate, parseTime } from "../../../../../lib/slots";

// PATCH /api/admin/bookings/:id
//   { "action": "confirm" }
//   { "action": "cancel" }
//   { "action": "reschedule", "date": "YYYY-MM-DD", "time": "HH:MM" }
// Staff only. Cancelling frees the slot again; rescheduling follows the same
// rules as a new booking (open hours, not in the past, not taken).

function respond(result: ChangeResult) {
  if (result.ok) return json({ booking: result.booking });
  if (result.error === "not_found") return json({ error: "Booking not found." }, 404);
  if (result.error === "bad_state") {
    return json({ error: "That booking can't be changed that way (check its status)." }, 409);
  }
  const { status, message } = SLOT_FAILURE_MESSAGES[result.error];
  return json({ error: message }, status);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const denied = await requireAdminApi(request);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isUuid(id)) return json({ error: "Booking not found." }, 404);

  const parsed = await readJsonBody(request, 2_000);
  if (!parsed.ok) return parsed.response;
  if (!isPlainObject(parsed.body)) return json({ error: "Send a JSON object." }, 400);
  const { action, date, time } = parsed.body;

  try {
    if (action === "confirm") return respond(await confirmBooking(id));
    if (action === "cancel") return respond(await cancelBooking(id));
    if (action === "reschedule") {
      if (typeof date !== "string" || !parseDate(date)) return json({ error: "Choose a valid date." }, 400);
      if (typeof time !== "string" || parseTime(time) === null) return json({ error: "Choose a valid time." }, 400);
      return respond(await rescheduleBooking(id, date, time));
    }
    return json({ error: "action must be confirm, cancel or reschedule." }, 400);
  } catch (error) {
    return serverError(error);
  }
}
