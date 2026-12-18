"use client";

/*
  The map of doctors. On phones: a full-screen view opened with the floating "Map" button on the
  doctor list, with a "List" button to go back (the phone's back button also returns to the list).
  On tablets and computers: a column next to the list, always there (MapPanel).
  Shows every doctor as a pin (red numbered = matches the filters, numbered by distance so
  1 = the nearest; light peach = doesn't match), and a preview card when a pin is tapped.
*/
import { useMemo, useState } from "react";
import { DoctorMap, type MapPin } from "@/components/map/DoctorMap";
import { MapPreviewCard } from "@/components/map/MapPreviewCard";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import type { DayInfo } from "@/lib/days";
import { useBackButtonClose, useLockPageScroll } from "@/lib/useOverlay";

type MapScreenProps = {
  open: boolean;
  onClose: () => void;
  doctors: Doctor[]; // every doctor (all get a pin)
  shownDoctors: Doctor[]; // the doctors the filters keep, in list order (they get numbers)
  days: DayInfo[];
  onOpenDoctor: (doctorId: string) => void;
};

type MapContentProps = Omit<MapScreenProps, "open" | "onClose"> & {
  onClose?: () => void; // phones only: the "List" button
};

// Gives every doctor a pin. Doctors the filters keep are numbered by distance, 1 = the nearest
// (the distance on their card, from the "you are here" spot; equal distances keep their list order).
// Doctors outside the filters get no number.
function buildPins(doctors: Doctor[], shownDoctors: Doctor[]): MapPin[] {
  const nearestFirst = [...shownDoctors].sort((a, b) => a.distanceKm - b.distanceKm);
  return doctors.map((doctor) => {
    const index = nearestFirst.findIndex((shown) => shown.id === doctor.id);
    return { doctor, number: index >= 0 ? index + 1 : null };
  });
}

// What's inside the map view (on phones created fresh each time the map opens, so no old pin stays selected)
function MapContent({ onClose, doctors, shownDoctors, days, onOpenDoctor }: MapContentProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pins = useMemo(() => buildPins(doctors, shownDoctors), [doctors, shownDoctors]);
  const selectedPin = pins.find((pin) => pin.doctor.id === selectedId) ?? null;
  const someOutside = pins.some((pin) => pin.number === null);

  return (
    <>
      <DoctorMap pins={pins} selectedId={selectedId} onPinTap={setSelectedId} onEmptyTap={() => setSelectedId(null)} />

      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col items-start gap-2">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white pr-4 pl-3 text-[14px] font-medium shadow-sm active:bg-quote"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            {words.map.backToList}
          </button>
        )}

        {someOutside && (
          <div className="flex flex-col gap-1 rounded-xl bg-white/95 px-3 py-2 text-[12px] text-body shadow-sm">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-white bg-brand shadow-[0_0_0_1px_#dcd8d2]" />
              {words.map.matches}
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-[#e7b3a2] bg-[#f8e1d8]" />
              {words.map.outside}
            </span>
          </div>
        )}
      </div>

      {selectedPin && (
        <div className="absolute inset-x-3 bottom-[max(16px,env(safe-area-inset-bottom))] z-10 mx-auto max-w-md">
          <MapPreviewCard pin={selectedPin} days={days} onOpen={() => onOpenDoctor(selectedPin.doctor.id)} />
        </div>
      )}
    </>
  );
}

// The map as a column next to the list on tablets and computers: always there, no "List" button
export function MapPanel(props: Omit<MapContentProps, "onClose">) {
  return <MapContent {...props} />;
}

// The map view on phones: full screen, on top of the list
export function MapScreen({ open, ...contentProps }: MapScreenProps) {
  useBackButtonClose("view", "map", open, contentProps.onClose);
  useLockPageScroll(open);

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={words.map.label} className="fixed inset-y-0 right-0 left-0 z-30 mx-auto w-full max-w-md overflow-hidden bg-[#f2f1ef]">
      <MapContent {...contentProps} />
    </div>
  );
}
