"use client";

/*
  The row of filter buttons under the search box: Date, Time, Distance,
  and "More filters". Tapping Date/Time/Distance slides up a list of choices.
*/
import { useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { words } from "@/data/words";
import {
  DATE_OPTIONS,
  DISTANCE_OPTIONS,
  TIME_OPTIONS,
  countMoreFilters,
  type Filters,
} from "@/lib/filters";

type MainFilter = "date" | "time" | "distance";

type Choice = { id: string; label: string };

// The title and choices for each of the three main filters
const MENUS: Record<MainFilter, { title: string; choices: Choice[] }> = {
  date: {
    title: words.filters.date,
    choices: (Object.keys(DATE_OPTIONS) as (keyof typeof DATE_OPTIONS)[]).map((id) => ({ id, label: words.filters.dateOptions[id] })),
  },
  time: {
    title: words.filters.time,
    choices: (Object.keys(TIME_OPTIONS) as (keyof typeof TIME_OPTIONS)[]).map((id) => ({ id, label: words.filters.timeOptions[id] })),
  },
  distance: {
    title: words.filters.distance,
    choices: (Object.keys(DISTANCE_OPTIONS) as (keyof typeof DISTANCE_OPTIONS)[]).map((id) => ({ id, label: words.filters.distanceOptions[id] })),
  },
};

type FilterRowProps = {
  filters: Filters;
  onChange: (next: Filters) => void;
  onOpenMore: () => void;
};

// Finds the text to show for a chosen filter, e.g. "After 5 PM"
function getChosenLabel(key: MainFilter, filters: Filters): string | null {
  const chosenId = filters[key];
  if (!chosenId) return null;
  return MENUS[key].choices.find((choice) => choice.id === chosenId)?.label ?? null;
}

// The swipeable row of filter buttons, plus the panel of choices
export function FilterRow({ filters, onChange, onOpenMore }: FilterRowProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuKey, setMenuKey] = useState<MainFilter>("date");
  const moreCount = countMoreFilters(filters);
  const menu = MENUS[menuKey];
  const currentId = filters[menuKey];

  // Opens the panel of choices for one filter
  function openMenu(key: MainFilter) {
    setMenuKey(key);
    setSheetOpen(true);
  }

  // Saves the picked choice (or clears it) and closes the panel
  function pick(id: string | null) {
    onChange({ ...filters, [menuKey]: id });
    setSheetOpen(false);
  }

  return (
    <>
      <div className="no-scrollbar soft-ends flex gap-1.5 overflow-x-auto px-4 py-2.5">
        {(Object.keys(MENUS) as MainFilter[]).map((key) => {
          const chosen = getChosenLabel(key, filters);
          return chosen ? (
            <button
              key={key}
              type="button"
              onClick={() => openMenu(key)}
              className="flex min-h-10 flex-none items-center gap-1.5 rounded-full border border-brand bg-brand-soft px-3 py-1 text-left"
            >
              <span className="flex flex-col leading-tight">
                <span className="text-[11px] text-muted">{MENUS[key].title}</span>
                <span className="text-[13.5px] font-semibold text-brand-ink">{chosen}</span>
              </span>
              <span className="text-[10px] text-brand-ink">▾</span>
            </button>
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => openMenu(key)}
              className="flex min-h-10 flex-none items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[13.5px]"
            >
              {MENUS[key].title}
              <span className="text-[10px] text-muted">▾</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          className={`flex min-h-10 flex-none items-center gap-1.5 rounded-full border px-3 text-[13.5px] ${
            moreCount > 0 ? "border-brand bg-brand-soft font-medium text-brand-ink" : "border-line bg-white"
          }`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" />
            <circle cx="10" cy="12" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
          {words.filters.more}
          {moreCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white">
              {moreCount}
            </span>
          )}
        </button>
      </div>

      <BottomSheet name="filter" label={menu.title} open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <div className="px-4 pb-6">
          <div className="pb-2 text-lg font-semibold">{menu.title}</div>
          <div className="flex flex-col">
            {menu.choices.map((choice) => {
              const isChosen = choice.id === currentId;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => pick(choice.id)}
                  className="flex min-h-12 items-center justify-between border-b border-line-soft text-left text-[15px] active:bg-quote"
                >
                  <span className={isChosen ? "font-semibold" : ""}>{choice.label}</span>
                  {isChosen && <span className="font-semibold text-brand">✓</span>}
                </button>
              );
            })}
          </div>
          {currentId && (
            <button
              type="button"
              onClick={() => pick(null)}
              className="mt-3 min-h-11 text-[14px] font-medium text-muted underline underline-offset-4"
            >
              {words.filters.clear}
            </button>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
