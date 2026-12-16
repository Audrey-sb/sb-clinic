import { requireAdminApi } from "../../../../lib/admin-auth";
import { getRescheduleSlotTimes, isUuid } from "../../../../lib/booking-service";
import { json, serverError } from "../../../../lib/request-guards";
import { parseDate } from "../../../../lib/slots";

// GET /api/admin/slots?bookingId=<uuid>&date=YYYY-MM-DD
// Staff only. Free start times for moving an existing booking (same dentist and
// service). The booking's own current slot counts as free.
export async function GET(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const bookingId = params.get("bookingId");
  const date = params.get("date");
  if (!isUuid(bookingId) || !date || !parseDate(date)) {
    return json({ error: "Provide bookingId and date (YYYY-MM-DD)." }, 400);
  }

  try {
    const slots = await getRescheduleSlotTimes(bookingId, date);
    if (slots === null) return json({ error: "Booking not found." }, 404);
    return json({ slots });
  } catch (error) {
    return serverError(error);
  }
}
