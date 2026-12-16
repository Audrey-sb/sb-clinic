"use client";

import { useRouter } from "next/navigation";

type Props = {
  date: string;
  dentistId: string;
  status: string;
  today: string;
  dentists: { id: number; name: string }[];
};

const fieldClass =
  "mt-1 rounded border border-gray-300 bg-white p-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400";

// The filters live in the URL (?date=&dentistId=&status=), so a filtered view can
// be bookmarked and the server component re-queries on every change.
export default function AdminFilters({ date, dentistId, status, today, dentists }: Props) {
  const router = useRouter();

  function go(next: { date?: string; dentistId?: string; status?: string }) {
    const merged = { date, dentistId, status, ...next };
    const params = new URLSearchParams();
    if (merged.date) params.set("date", merged.date);
    if (merged.dentistId) params.set("dentistId", merged.dentistId);
    if (merged.status) params.set("status", merged.status);
    router.push(`/admin?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div>
        <label htmlFor="f-date" className="block text-sm font-semibold text-brand-navy">Day</label>
        <input
          id="f-date"
          type="date"
          value={date}
          onChange={(e) => e.target.value && go({ date: e.target.value })}
          className={fieldClass}
        />
      </div>
      {date !== today && (
        <button
          type="button"
          onClick={() => go({ date: today })}
          className="rounded border border-blue-600 px-3 py-2 text-blue-600 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
        >
          Today
        </button>
      )}
      <div>
        <label htmlFor="f-dentist" className="block text-sm font-semibold text-brand-navy">Dentist</label>
        <select id="f-dentist" value={dentistId} onChange={(e) => go({ dentistId: e.target.value })} className={fieldClass}>
          <option value="">All dentists</option>
          {dentists.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="f-status" className="block text-sm font-semibold text-brand-navy">Status</label>
        <select id="f-status" value={status} onChange={(e) => go({ status: e.target.value })} className={fieldClass}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
    </div>
  );
}
