import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import BookingForm from "../../components/BookingForm";
import { getCatalog } from "../../lib/booking-service";
import { MAX_DAYS_AHEAD, todayInClinic, toLocalDateTime } from "../../lib/slots";

export const metadata: Metadata = {
  title: "Book an appointment | Parkside Dental",
  description: "Choose a service and dentist, pick a free time and book online.",
};

// The service and dentist lists come from the database, so they are read at
// request time behind a Suspense boundary (cacheComponents is on).
async function BookingLoader() {
  await connection();

  let catalog;
  try {
    catalog = await getCatalog();
  } catch (error) {
    console.error("Booking page: could not load services.", error instanceof Error ? error.name : "unknown");
    return (
      <p className="rounded-lg bg-blue-50 p-4 text-gray-700" role="alert">
        Online booking isn&apos;t available right now. Please call us on +1 555 123 4567 or email
        hello@parksidedental.com and we will find a time that suits you.
      </p>
    );
  }

  const now = new Date();
  const today = todayInClinic(now);
  const lastDay = toLocalDateTime(new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000)).date;

  return (
    <BookingForm
      services={catalog.services}
      dentists={catalog.dentists}
      today={today}
      lastDay={lastDay}
    />
  );
}

export default function BookPage() {
  return (
    <div className="mx-auto max-w-2xl p-6 py-12">
      <h1 className="text-3xl font-bold text-brand-navy">Book an appointment</h1>
      <p className="mt-2 text-gray-600">
        Choose a service and dentist, pick a free time, and tell us how to reach you. All times are
        Sydney time.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-gray-600">Loading booking form…</p>}>
          <BookingLoader />
        </Suspense>
      </div>
    </div>
  );
}
