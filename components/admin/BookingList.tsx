"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type AdminBooking = {
  id: string;
  reference: string;
  status: "pending" | "confirmed" | "cancelled";
  date: string;
  time: string;
  durationMinutes: number;
  service: string;
  dentist: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
};

const badge: Record<AdminBooking["status"], string> = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-100 text-green-900",
  cancelled: "bg-gray-200 text-gray-700",
};

const buttonClass =
  "rounded px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-60";

function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function BookingCard({ booking, today }: { booking: AdminBooking; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [newDate, setNewDate] = useState(booking.date);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [newTime, setNewTime] = useState("");

  const active = booking.status !== "cancelled";

  async function patch(body: object): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        router.refresh();
        return true;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "That didn't work. Please try again.");
      return false;
    } catch {
      setError("Could not reach the server. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function loadSlots(date: string) {
    setNewDate(date);
    setNewTime("");
    setSlots(null);
    if (!date) return;
    setSlotsLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/slots?bookingId=${booking.id}&date=${date}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load times.");
      setSlots(data.slots as string[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load times.");
    } finally {
      setSlotsLoading(false);
    }
  }

  async function saveReschedule() {
    if (!newDate || !newTime) return;
    const ok = await patch({ action: "reschedule", date: newDate, time: newTime });
    if (ok) setRescheduling(false);
    else await loadSlots(newDate); // the time may have just been taken: show fresh times
  }

  return (
    <li className="rounded-xl bg-white p-4 shadow">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-brand-navy">
            {formatTime(booking.time)} <span className="text-sm font-normal text-gray-600">({booking.durationMinutes} min)</span>
          </p>
          <p className="font-semibold">{booking.patientName}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${badge[booking.status]}`}>
          {booking.status}
        </span>
      </div>

      <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm text-gray-700 sm:grid-cols-2">
        <div><dt className="inline font-semibold">Service: </dt><dd className="inline">{booking.service}</dd></div>
        <div><dt className="inline font-semibold">Dentist: </dt><dd className="inline">{booking.dentist}</dd></div>
        <div><dt className="inline font-semibold">Phone: </dt><dd className="inline">{booking.patientPhone}</dd></div>
        <div><dt className="inline font-semibold">Email: </dt><dd className="inline break-all">{booking.patientEmail}</dd></div>
        <div><dt className="inline font-semibold">Reference: </dt><dd className="inline font-mono">{booking.reference}</dd></div>
      </dl>

      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {booking.status === "pending" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => patch({ action: "confirm" })}
              className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
            >
              Confirm
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setRescheduling((r) => !r);
              setConfirmingCancel(false);
              if (!rescheduling) void loadSlots(booking.date >= today ? booking.date : today);
            }}
            className={`${buttonClass} border border-blue-600 text-blue-600 hover:bg-blue-50`}
          >
            Reschedule
          </button>
          {!confirmingCancel ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmingCancel(true);
                setRescheduling(false);
              }}
              className={`${buttonClass} border border-red-600 text-red-700 hover:bg-red-50`}
            >
              Cancel booking
            </button>
          ) : (
            <span className="flex items-center gap-2 text-sm" role="group" aria-label="Confirm cancellation">
              Cancel this booking?
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await patch({ action: "cancel" })) setConfirmingCancel(false);
                }}
                className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}
              >
                Yes, cancel it
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingCancel(false)}
                className={`${buttonClass} border border-gray-300 text-gray-700 hover:bg-gray-50`}
              >
                Keep it
              </button>
            </span>
          )}
        </div>
      )}

      {rescheduling && (
        <div className="mt-3 rounded-lg bg-blue-50 p-3">
          <label htmlFor={`rs-${booking.id}`} className="text-sm font-semibold text-brand-navy">New date</label>
          <input
            id={`rs-${booking.id}`}
            type="date"
            min={today}
            value={newDate}
            onChange={(e) => void loadSlots(e.target.value)}
            className="ml-2 rounded border border-gray-300 bg-white p-1.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
          />
          <div className="mt-2" aria-live="polite">
            {slotsLoading ? (
              <p className="text-sm text-gray-600">Loading free times…</p>
            ) : slots && slots.length === 0 ? (
              <p className="text-sm text-gray-600">No free times that day.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots?.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={newTime === slot}
                    onClick={() => setNewTime(slot)}
                    className={`${buttonClass} border ${
                      newTime === slot ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white hover:bg-blue-100"
                    }`}
                  >
                    {formatTime(slot)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={busy || !newTime}
            onClick={saveReschedule}
            className={`${buttonClass} mt-3 bg-blue-600 text-white hover:bg-blue-700`}
          >
            Save new time
          </button>
        </div>
      )}

      {error && <p className="mt-3 rounded bg-red-50 p-2 text-sm text-red-800" role="alert">{error}</p>}
    </li>
  );
}

export default function BookingList({ bookings, today }: { bookings: AdminBooking[]; today: string }) {
  if (bookings.length === 0) {
    return <p className="rounded-lg bg-white p-6 text-gray-600 shadow">No bookings match these filters.</p>;
  }
  return (
    <ul className="space-y-4">
      {bookings.map((b) => (
        <BookingCard key={b.id} booking={b} today={today} />
      ))}
    </ul>
  );
}
