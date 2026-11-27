/*
  The small card that slides up when you tap a pin on the map: the doctor's
  pin number, name, rating, distance, fee and next free serial.
  Tapping it opens the full doctor pop-up.
*/
import type { MapPin } from "@/components/map/DoctorMap";
import { words } from "@/data/words";
import { formatFee, getNextFreeDay, getShortDayLabel, type DayInfo } from "@/lib/days";

type MapPreviewCardProps = {
  pin: MapPin;
  days: DayInfo[]; // the next two weeks (empty for a split second while loading)
  onOpen: () => void;
};

// Shows the preview card for one pin
export function MapPreviewCard({ pin, days, onOpen }: MapPreviewCardProps) {
  const { doctor, number } = pin;
  const nextFree = getNextFreeDay(doctor, days);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${doctor.name}. ${words.map.openDoctor}`}
      className="flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-[0_8px_28px_rgba(0,0,0,0.18)] active:bg-quote"
    >
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-[14px] font-semibold ${
          number ? "bg-brand text-white" : "border-2 border-[#e7b3a2] bg-[#f8e1d8]"
        }`}
      >
        {number ?? ""}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {number === null && (
          <span className="self-start rounded-md bg-[#f8e1d8] px-1.5 py-0.5 text-[11.5px] font-medium text-brand-ink">
            {words.map.outside}
          </span>
        )}
        <span className="truncate text-[16px] font-semibold">{doctor.name}</span>
        <span className="text-[13px] text-body">
          <span className="font-semibold text-ink">★ {doctor.rating.toFixed(1)}</span> · {words.doctor.kmAway(doctor.distanceKm)} ·{" "}
          {formatFee(doctor.fee)}
        </span>
        {days.length > 0 && (
          <span className={`text-[13px] font-medium ${nextFree ? "text-brand-ink" : "text-muted"}`}>
            {nextFree ? words.map.nextFree(getShortDayLabel(nextFree.day), nextFree.left) : words.map.noFreeSerial}
          </span>
        )}
      </span>

      <span aria-hidden="true" className="flex-none text-2xl leading-none text-muted">
        ›
      </span>
    </button>
  );
}
