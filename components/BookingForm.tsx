"use client";

import { useEffect, useState } from "react";

type Service = {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
};
type Dentist = { id: number; name: string; role: string; serviceIds: number[] };
type Confirmation = {
  reference: string;
  service: string;
  dentist: string;
  date: string;
  time: string;
  durationMinutes: number;
};

type Props = { services: Service[]; dentists: Dentist[]; today: string; lastDay: string };

const inputClass =
  "mt-1 w-full rounded border border-gray-300 bg-white p-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400";

function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BookingForm({ services, dentists, today, lastDay }: Props) {
  const [serviceId, setServiceId] = useState<number | "">("");
  const [dentistId, setDentistId] = useState<number | "">("");
  const [date, setDate] = useState("");
  const [slotsResult, setSlotsResult] = useState<{
    key: string;
    slots: string[] | null;
    error: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const availableDentists = dentists.filter((d) => serviceId !== "" && d.serviceIds.includes(serviceId));

  // Free slots are fetched whenever the service, dentist or date changes. The
  // result is stored with the key it was fetched for, so "loading" is simply
  // "we have a key but no result for it yet".
  const slotsKey =
    serviceId !== "" && dentistId !== "" && date ? `${serviceId}|${dentistId}|${date}|${reloadKey}` : null;
  const current = slotsKey !== null && slotsResult?.key === slotsKey ? slotsResult : null;
  const slotsLoading = slotsKey !== null && current === null;
  const slots = current?.slots ?? null;
  const slotsError = current?.error ?? "";

  useEffect(() => {
    if (slotsKey === null) return;
    const controller = new AbortController();
    fetch(`/api/slots?serviceId=${serviceId}&dentistId=${dentistId}&date=${date}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load times.");
        setSlotsResult({ key: slotsKey, slots: data.slots as string[], error: "" });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setSlotsResult({
          key: slotsKey,
          slots: null,
          error: err.message || "Could not load times. Please try again.",
        });
      });
    return () => controller.abort();
  }, [slotsKey, serviceId, dentistId, date]);

  function chooseService(value: string) {
    const id = value === "" ? "" : Number(value);
    setServiceId(id);
    setTime("");
    // Keep the dentist only if they offer the new service; pick the only one if there is just one.
    const offering = dentists.filter((d) => id !== "" && d.serviceIds.includes(id));
    setDentistId(offering.length === 1 ? offering[0].id : offering.some((d) => d.id === dentistId) ? dentistId : "");
  }

  async function submit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (serviceId === "" || dentistId === "" || !date || !time) {
      setError("Please choose a service, dentist, date and time.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, dentistId, date, time, name, phone, email }),
      });
      const data = await res.json();
      if (res.status === 201) {
        setConfirmation(data.booking as Confirmation);
        return;
      }
      setError(data.error ?? "Something went wrong. Please try again.");
      // The time may have gone: show the fresh list so they can pick another.
      if (res.status === 409 || res.status === 400) {
        setTime("");
        setReloadKey((k) => k + 1);
      }
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div className="rounded-xl bg-white p-6 shadow" role="status">
        <h2 className="text-2xl font-bold text-brand-navy">Booking request received</h2>
        <p className="mt-2 text-gray-600">
          Your booking reference is{" "}
          <strong className="font-mono text-lg text-brand-navy">{confirmation.reference}</strong>.
          Please keep it. The clinic will confirm your appointment.
        </p>
        <dl className="mt-4 space-y-1 text-gray-700">
          <div><dt className="inline font-semibold">Service: </dt><dd className="inline">{confirmation.service} ({confirmation.durationMinutes} min)</dd></div>
          <div><dt className="inline font-semibold">Dentist: </dt><dd className="inline">{confirmation.dentist}</dd></div>
          <div><dt className="inline font-semibold">When: </dt><dd className="inline">{formatDate(confirmation.date)} at {formatTime(confirmation.time)} (Sydney time)</dd></div>
        </dl>
        <p className="mt-4 text-sm text-gray-600">
          Need to change it? Call +1 555 123 4567 or email hello@parksidedental.com and quote your reference.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div>
        <label htmlFor="service" className="font-semibold text-brand-navy">1. Service</label>
        <select id="service" className={inputClass} value={serviceId} onChange={(e) => chooseService(e.target.value)} required>
          <option value="">Choose a service…</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.durationMinutes} min · ${s.priceCents / 100}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="dentist" className="font-semibold text-brand-navy">2. Dentist</label>
        <select
          id="dentist"
          className={inputClass}
          value={dentistId}
          onChange={(e) => {
            setDentistId(e.target.value === "" ? "" : Number(e.target.value));
            setTime("");
          }}
          disabled={serviceId === ""}
          required
        >
          <option value="">{serviceId === "" ? "Choose a service first" : "Choose a dentist…"}</option>
          {availableDentists.map((d) => (
            <option key={d.id} value={d.id}>{d.name} · {d.role}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="date" className="font-semibold text-brand-navy">3. Date</label>
        <input
          id="date"
          type="date"
          className={inputClass}
          value={date}
          min={today}
          max={lastDay}
          onChange={(e) => {
            setDate(e.target.value);
            setTime("");
          }}
          disabled={dentistId === ""}
          required
        />
      </div>

      <fieldset>
        <legend className="font-semibold text-brand-navy">4. Time (Sydney time)</legend>
        <div className="mt-2" aria-live="polite">
          {dentistId === "" || !date ? (
            <p className="text-gray-600">Choose a service, dentist and date to see free times.</p>
          ) : slotsLoading ? (
            <p className="text-gray-600">Loading free times…</p>
          ) : slotsError ? (
            <p className="text-red-700" role="alert">{slotsError}</p>
          ) : slots && slots.length === 0 ? (
            <p className="text-gray-600">No free times that day. We may be closed, or fully booked. Try another date.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots?.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={time === slot}
                  onClick={() => setTime(slot)}
                  className={`rounded border px-2 py-2 text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 ${
                    time === slot
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-gray-300 bg-white text-gray-800 hover:bg-blue-50"
                  }`}
                >
                  {formatTime(slot)}
                </button>
              ))}
            </div>
          )}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="font-semibold text-brand-navy">Your name</label>
          <input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" required />
        </div>
        <div>
          <label htmlFor="phone" className="font-semibold text-brand-navy">Phone</label>
          <input id="phone" type="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0412 345 678" required />
        </div>
        <div>
          <label htmlFor="email" className="font-semibold text-brand-navy">Email</label>
          <input id="email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
      </div>

      {error && (
        <p className="rounded bg-red-50 p-3 text-red-800" role="alert">{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting || !time}
        className="rounded bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Booking…" : "Book appointment"}
      </button>
    </form>
  );
}
