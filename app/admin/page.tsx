import { Suspense } from "react";
import { connection } from "next/server";
import AdminFilters from "../../components/admin/AdminFilters";
import BookingList from "../../components/admin/BookingList";
import LogoutButton from "../../components/admin/LogoutButton";
import { requireAdminPage } from "../../lib/admin-auth";
import {
  BOOKING_STATUSES,
  listBookings,
  listDentistNames,
  type BookingStatus,
} from "../../lib/booking-service";
import { parseDate, todayInClinic } from "../../lib/slots";
import { parseId } from "../../lib/validation";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Reads the session cookie and the filters, so it must sit behind Suspense
// (cacheComponents). It checks the session itself: the proxy is not the only guard.
async function Bookings({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  await requireAdminPage();

  const params = await searchParams;
  const today = todayInClinic();
  const dateParam = first(params.date);
  const date = dateParam && parseDate(dateParam) ? dateParam : today;
  const dentistParam = first(params.dentistId);
  const dentistId = dentistParam ? parseId(dentistParam) : null;
  const statusParam = first(params.status);
  const status = BOOKING_STATUSES.includes(statusParam as BookingStatus)
    ? (statusParam as BookingStatus)
    : undefined;

  let data: Awaited<ReturnType<typeof loadData>> | null = null;
  try {
    data = await loadData(date, dentistId, status);
  } catch (error) {
    console.error("Admin page: could not load bookings.", error instanceof Error ? error.name : "unknown");
  }

  if (!data) {
    return (
      <p className="rounded-lg bg-red-50 p-4 text-red-800" role="alert">
        Could not load bookings. Check that DATABASE_URL is set and the database has been set up
        (npm run db:setup).
      </p>
    );
  }

  return (
    <>
      <AdminFilters
        date={date}
        dentistId={dentistId ? String(dentistId) : ""}
        status={status ?? ""}
        today={today}
        dentists={data.dentists}
      />
      <p className="mt-6 text-sm text-gray-600">
        {data.bookings.length} booking{data.bookings.length === 1 ? "" : "s"} on {date} (Sydney time)
      </p>
      <div className="mt-3">
        <BookingList bookings={data.bookings} today={today} />
      </div>
    </>
  );
}

async function loadData(date: string, dentistId: number | null, status: BookingStatus | undefined) {
  const [bookings, dentists] = await Promise.all([
    listBookings({ date, dentistId: dentistId ?? undefined, status }),
    listDentistNames(),
  ]);
  return { bookings, dentists };
}

export default function AdminPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-navy">Bookings</h1>
        <LogoutButton />
      </div>
      <div className="mt-6">
        <Suspense fallback={<p className="text-gray-600">Loading bookings…</p>}>
          <Bookings searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
