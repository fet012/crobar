"use client";

import { aSecondary } from "@/lib/adminUi";
import { formatDateTime } from "@/lib/lagos";

export const dateTime = (iso: string | null) => (iso ? formatDateTime(new Date(iso)) : "Never");
export const dateOnly = (iso: string | null) => dateTime(iso).split(",")[0];
export const people = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export function Notice({ children, bad = false }: { children: React.ReactNode; bad?: boolean }) {
  return <p className={`border-l-4 bg-cream/60 px-4 py-3 text-body text-pitch ${bad ? "border-flag" : "border-gold"}`}>{children}</p>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-4">
      <button type="button" className={aSecondary} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="text-body text-pitch">
        Page {page} of {pages}
      </span>
      <button type="button" className={aSecondary} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
