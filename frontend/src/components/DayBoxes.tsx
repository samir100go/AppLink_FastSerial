"use client";

/*
  The day boxes: each box shows the day, the date, and how many serials are left
  ("5 left", "Full" or "Closed"). On the card they sit in one row of 6;
  in the pop-up they're a longer row you swipe sideways.
*/
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { getDayName, getDayStatus, type DayInfo } from "@/lib/days";

type DayBoxesProps = {
  doctor: Doctor;
  days: DayInfo[]; // empty for a split second while we read today's date
  selectedOffset: number | null;
  onPick: (offset: number) => void;
  swipeable?: boolean; // true = swipe sideways (pop-up), false = fixed row of 6 (card)
  placeholderCount?: number;
};

// Shows the row of day boxes for one doctor
export function DayBoxes({ doctor, days, selectedOffset, onPick, swipeable = false, placeholderCount = 6 }: DayBoxesProps) {
  const rowStyle = swipeable
    ? "no-scrollbar flex gap-2 overflow-x-auto px-4"
    : "grid grid-cols-6 gap-1.5";
  const boxSize = swipeable ? "w-[64px] flex-none" : "";

  // Grey placeholders while today's date is being read
  if (days.length === 0) {
    return (
      <div className={rowStyle} aria-hidden="true">
        {Array.from({ length: placeholderCount }, (_, i) => (
          <div key={i} className={`h-[68px] animate-pulse rounded-lg bg-quote ${boxSize}`} />
        ))}
      </div>
    );
  }

  return (
    <div className={rowStyle}>
      {days.map((day) => {
        const status = getDayStatus(doctor, day);
        const name = getDayName(day);
        const base = `flex h-[68px] flex-col items-center justify-between rounded-lg border px-1 py-1.5 ${boxSize}`;

        if (status.kind !== "open") {
          return (
            <div key={day.offset} className={`${base} border-dashed border-line text-faint`}>
              <span className="text-[11px]">{name}</span>
              <span className="text-[16px] font-medium leading-none">{day.dayOfMonth}</span>
              <span className="text-[10.5px]">{status.kind === "full" ? words.days.full : words.days.closed}</span>
            </div>
          );
        }

        const isSelected = day.offset === selectedOffset;
        return (
          <button
            key={day.offset}
            type="button"
            aria-pressed={isSelected}
            onClick={(event) => {
              event.stopPropagation();
              onPick(day.offset);
            }}
            className={`${base} ${
              isSelected
                ? "border-brand bg-brand text-white"
                : "border-brand-line bg-brand-soft text-brand-ink active:border-brand"
            }`}
          >
            <span className="text-[11px] font-medium">{name}</span>
            <span className="text-[16px] font-semibold leading-none">{day.dayOfMonth}</span>
            <span className="text-[10.5px] font-medium">{words.days.left(status.left)}</span>
          </button>
        );
      })}
    </div>
  );
}
