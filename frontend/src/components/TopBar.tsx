/*
  The top of the doctor list: the FastSerial name, a profile icon, and the search box.
  The search box shows the kind of doctor and, if the list came from a search, the patient's
  own words. Tapping it goes back to the Home page (with those words still in the box).
*/
import Link from "next/link";
import type { DoctorType } from "@/data/doctorTypes";
import { words } from "@/data/words";

type TopBarProps = {
  doctorType: DoctorType;
  searchText: string | null; // the patient's words from the Home page, or null if they browsed
};

// Shows the app name, profile icon and the search box (a link back to the Home page)
export function TopBar({ doctorType, searchText }: TopBarProps) {
  return (
    <header className="bg-white px-4 pt-3 pb-3">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-lg font-semibold tracking-tight text-brand">
          {words.appName}
        </Link>
        <span
          role="img"
          aria-label={words.topBar.profile}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
        </span>
      </div>
      <Link
        href="/"
        aria-label={words.search.change}
        className="mt-3 flex items-center gap-3 rounded-xl border border-line px-4 py-2.5 active:border-muted"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-muted" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-medium">{words.search.doctorType[doctorType]}</div>
          <div className="truncate text-xs text-muted">{searchText ? `“${searchText}”` : words.search.area}</div>
        </div>
      </Link>
    </header>
  );
}
