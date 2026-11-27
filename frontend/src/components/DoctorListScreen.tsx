"use client";

/*
  The doctor list screen (at /doctors, opened by the Home page's search or a "browse" link).
  Puts together the top bar, filters, "What brings you in?", the doctor cards,
  the "More filters" panel, the doctor pop-up, the floating "Map" and "AI Agent" buttons,
  the map view and (for emergencies) the red "Call 999" box, and remembers what's picked.
  The doctors come from the database (app/doctors/page.tsx loads them); the starting
  filters and reason come from the web address (components/DoctorListFromAddress.tsx).
*/
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CareChips } from "@/components/CareChips";
import { DoctorCard } from "@/components/DoctorCard";
import { DoctorPopup } from "@/components/DoctorPopup";
import { EmergencyBox } from "@/components/EmergencyBox";
import { FilterRow } from "@/components/FilterRow";
import { MapScreen } from "@/components/map/MapScreen";
import { MoreFiltersSheet } from "@/components/MoreFiltersSheet";
import { TopBar } from "@/components/TopBar";
import { CARE_IDS_BY_TYPE, type CareId, type Doctor, type DoctorType } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { noteInAppMove, useFinishedBookings } from "@/lib/appHistory";
import { getNextDays } from "@/lib/days";
import { NO_FILTERS, filterDoctors, type Filters } from "@/lib/filters";
import { chatAddress } from "@/lib/listAddress";
import { applyLiveSerials, useLiveSerials } from "@/lib/liveSerials";
import { useToday } from "@/lib/useToday";

type DoctorListScreenProps = {
  doctors: Doctor[]; // the doctors to list, already in list order
  doctorType: DoctorType; // which type of doctors they are (decides the "What brings you in?" reasons)
  initialFilters: Filters; // the filters to start with (set by FastSerial AI, or none)
  initialCareId: CareId | null; // the reason to start with (null = the first one)
  bestMatches: boolean; // true when FastSerial AI set the list: shows "Best matches for you"
  searchText: string | null; // the patient's own words from the Home page, shown in the search box
  emergencyMessage: string | null; // FastSerial AI's emergency message: shows the red "Call 999" box
};

// The whole doctor list screen
export function DoctorListScreen({
  doctors,
  doctorType,
  initialFilters,
  initialCareId,
  bestMatches,
  searchText,
  emergencyMessage,
}: DoctorListScreenProps) {
  const router = useRouter();
  const today = useToday();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [careId, setCareId] = useState<CareId>(initialCareId ?? CARE_IDS_BY_TYPE[doctorType][0]);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupDoctorId, setPopupDoctorId] = useState<string | null>(null);
  const [popupDay, setPopupDay] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  const cardDays = useMemo(() => (today ? getNextDays(today, 6) : []), [today]);
  const popupDays = useMemo(() => (today ? getNextDays(today, 14) : []), [today]);
  // The live "N left" numbers from the database, put into each doctor (refreshed every minute)
  const { live, refresh: refreshLiveSerials } = useLiveSerials(doctors, popupDays);
  const liveDoctors = useMemo(() => applyLiveSerials(doctors, live, popupDays), [doctors, live, popupDays]);
  const shownDoctors = useMemo(() => filterDoctors(liveDoctors, filters, today), [liveDoctors, filters, today]);
  const popupDoctor = liveDoctors.find((doctor) => doctor.id === popupDoctorId) ?? null;

  // Coming back after "Done" on the booking page: close the pop-up and the map, and read the new "N left" numbers.
  // (React's recommended way to react to an outside change: compare with the last count we handled, while drawing.)
  const finishedBookings = useFinishedBookings();
  const [handledBookings, setHandledBookings] = useState(finishedBookings);
  if (finishedBookings !== handledBookings) {
    setHandledBookings(finishedBookings);
    setPopupOpen(false);
    setMapOpen(false);
    refreshLiveSerials();
  }

  // "AI Agent": opens the FastSerial AI chat, telling it what the list shows right now
  function openChat() {
    noteInAppMove();
    router.push(chatAddress({ doctorType, careId, filters }));
  }

  // Opens the pop-up for a doctor, on a picked day or with no day picked yet
  function openDoctor(doctorId: string, dayOffset: number | null) {
    setPopupDoctorId(doctorId);
    setPopupDay(dayOffset);
    setPopupOpen(true);
  }

  return (
    <main className="pb-28">
      <TopBar doctorType={doctorType} searchText={searchText} />

      {emergencyMessage && (
        <div className="bg-white px-4 pb-3">
          <EmergencyBox message={emergencyMessage} />
        </div>
      )}

      <div className="sticky top-0 z-20 border-y border-line-soft bg-white">
        <FilterRow filters={filters} onChange={setFilters} onOpenMore={() => setMoreFiltersOpen(true)} />
      </div>

      <div className="pt-4">
        <h1 className="px-4 pb-3 text-2xl font-semibold tracking-tight">{words.results.count(shownDoctors.length, doctorType)}</h1>
        <CareChips doctorType={doctorType} selected={careId} onSelect={setCareId} />
      </div>

      {bestMatches && shownDoctors.length > 0 && (
        <div className="flex items-center gap-3 px-4 pt-1 pb-4">
          <div className="h-px flex-1 bg-brand-line" />
          <div className="flex items-center gap-2 rounded-full border border-brand-line bg-brand-soft px-4 py-2 whitespace-nowrap text-brand-ink">
            <span className="text-[13px]" aria-hidden="true">
              ✦
            </span>
            <span className="text-[14px] font-semibold tracking-tight">{words.results.bestMatches}</span>
          </div>
          <div className="h-px flex-1 bg-brand-line" />
        </div>
      )}

      {shownDoctors.length > 0 ? (
        <div className="border-t border-line-soft">
          {shownDoctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              days={cardDays}
              careId={careId}
              onOpen={(dayOffset) => openDoctor(doctor.id, dayOffset)}
            />
          ))}
        </div>
      ) : (
        <div className="mx-4 mt-2 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
          <div className="text-[16px] font-semibold">{words.results.emptyTitle}</div>
          <div className="text-[14px] text-muted">{words.results.emptyHint}</div>
          <button
            type="button"
            onClick={() => setFilters(NO_FILTERS)}
            className="mt-2 min-h-11 rounded-full border border-ink px-5 text-[14px] font-medium"
          >
            {words.results.clearAll}
          </button>
        </div>
      )}

      {/* Floating "Map" and "AI Agent" buttons, side by side near the bottom of the screen */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(20px,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-md justify-center gap-3">
        <button
          type="button"
          onClick={() => setMapOpen(true)}
          className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] active:bg-black"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
          {words.map.open}
        </button>
        <button
          type="button"
          onClick={openChat}
          className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full bg-brand px-5 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(185,78,54,0.35)] active:bg-brand-dark"
        >
          <span className="text-[15px]" aria-hidden="true">
            ✦
          </span>
          {words.chat.open}
        </button>
      </div>

      <MapScreen
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        doctors={liveDoctors}
        shownDoctors={shownDoctors}
        days={popupDays}
        onOpenDoctor={(doctorId) => openDoctor(doctorId, null)}
      />

      <MoreFiltersSheet
        open={moreFiltersOpen}
        onClose={() => setMoreFiltersOpen(false)}
        filters={filters}
        onChange={setFilters}
        matchingCount={shownDoctors.length}
      />

      <DoctorPopup
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
        doctor={popupDoctor}
        days={popupDays}
        selectedOffset={popupDay}
        onPickDay={setPopupDay}
        careId={careId}
      />
    </main>
  );
}
