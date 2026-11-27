/*
  The top of the doctor list: the FastSerial name, a profile icon,
  and the search box. The search box is only for show for now —
  the user will design how search works later.
*/
import { words } from "@/data/words";

// Shows the app name, profile icon and the (not yet tappable) search box
export function TopBar() {
  return (
    <header className="bg-white px-4 pt-3 pb-3">
      <div className="flex items-center justify-between">
        <span className="text-lg font-semibold tracking-tight text-brand">{words.appName}</span>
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

      <div className="mt-3 flex items-center gap-3 rounded-xl border border-line px-4 py-2.5">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-muted" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-medium">{words.search.specialty}</div>
          <div className="truncate text-xs text-muted">{words.search.area}</div>
        </div>
      </div>
    </header>
  );
}
