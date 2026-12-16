import type { Metadata } from "next";
import type { ReactNode } from "react";

// The staff area must never show up in search results.
export const metadata: Metadata = {
  title: "Staff admin | Parkside Dental",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-5xl p-6 py-10">{children}</div>;
}
