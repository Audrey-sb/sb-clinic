import { requireAdminApi } from "../../../../lib/admin-auth";
import { BOOKING_STATUSES, listBookings, type BookingStatus } from "../../../../lib/booking-service";
import { json, serverError } from "../../../../lib/request-guards";
import { parseDate, todayInClinic } from "../../../../lib/slots";
import { parseId } from "../../../../lib/validation";

// GET /api/admin/bookings?date=YYYY-MM-DD&dentistId=2&status=pending
// Staff only. date defaults to today in Sydney; dentistId and status are optional.
export async function GET(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const date = params.get("date") ?? todayInClinic();
  if (!parseDate(date)) return json({ error: "date must be YYYY-MM-DD." }, 400);

  const dentistParam = params.get("dentistId");
  const dentistId = dentistParam ? parseId(dentistParam) : null;
  if (dentistParam && !dentistId) return json({ error: "dentistId is not valid." }, 400);

  const statusParam = params.get("status");
  if (statusParam && !BOOKING_STATUSES.includes(statusParam as BookingStatus)) {
    return json({ error: "status must be pending, confirmed or cancelled." }, 400);
  }

  try {
    const bookings = await listBookings({
      date,
      dentistId: dentistId ?? undefined,
      status: (statusParam as BookingStatus | null) ?? undefined,
    });
    return json({ date, bookings });
  } catch (error) {
    return serverError(error);
  }
}
