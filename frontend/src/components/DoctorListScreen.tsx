"use client";

/*
  The doctor list screen (at /doctors, opened by the Home page's search or a "browse" link).
  Puts together the top bar, filters, "What brings you in?", the doctor cards,
  the "More filters" panel, the doctor pop-up, the floating "Map" and "AI Agent" buttons,
  the map view and (for emergencies) the red "Call 999" box, and remembers what's picked.
  The doctors come from the database (app/doctors/page.tsx loads them); the starting
  filters and reason come from the web address (components/DoctorListFromAddress.tsx).
  Tablets and computers (768 pixels wide and up): the map is a column on the left that stays
  in place while the list scrolls, so there's no "Map" button there. Big screens (1280 pixels and up):
  FastSerial AI's chat is a column on the right, and the list and map follow its answers.
  There, the map and the chat are floating rounded panels with gaps around them on a soft background, and
  every doctor is a separate card (look A1, the user's choice).
*/
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CareChips } from "@/components/CareChips";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { DoctorCard } from "@/components/DoctorCard";
import { DoctorPopup } from "@/components/DoctorPopup";
import { EmergencyBox } from "@/components/EmergencyBox";
import { FilterRow } from "@/components/FilterRow";
import { MapPanel, MapScreen } from "@/components/map/MapScreen";
import { MoreFiltersSheet } from "@/components/MoreFiltersSheet";
import { TopBar } from "@/components/TopBar";
import { CARE_IDS_BY_TYPE, type CareId, type Doctor, type DoctorType } from "@/data/doctorTypes";
import { words } from "@/data/words";
import type { AgentAnswer } from "@/lib/agentApi";
import { noteInAppMove, useFinishedBookings } from "@/lib/appHistory";
import { getNextDays } from "@/lib/days";
import { NO_FILTERS, filterDoctors, type Filters } from "@/lib/filters";
import { chatAddress, listAddress } from "@/lib/listAddress";
import { applyLiveSerials, useLiveSerials } from "@/lib/liveSerials";
import { LIST_COLUMN_WIDTH, useBigScreen, useWholeWidthPage, useWideScreen } from "@/lib/screenSize";
import { useToday } from "@/lib/useToday";

// The map and chat panels on tablets and computers: they stay in place under the top bar, with a gap all around
const SIDE_PANEL =
  "sticky top-[calc(var(--top-bar)_+_var(--gap))] my-(--gap) h-[calc(100dvh_-_var(--top-bar)_-_2_*_var(--gap))] min-w-0 flex-1 overflow-hidden rounded-[20px]";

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
  const wide = useWideScreen(); // tablet or computer: the map sits next to the list
  const big = useBigScreen(); // big screen: the chat sits next to the list too
  useWholeWidthPage();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [careId, setCareId] = useState<CareId>(initialCareId ?? CARE_IDS_BY_TYPE[doctorType][0]);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupDoctorId, setPopupDoctorId] = useState<string | null>(null);
  const [popupDay, setPopupDay] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  // A new address starts the list afresh with its own choices. On tablets and computers the screen stays
  // (so the map and the chat don't reload) and only the choices change, e.g. when FastSerial AI answers in
  // the chat column; on phones a new address makes a whole new screen (see DoctorListFromAddress).
  const startAddress = listAddress({ doctorType, careId: initialCareId, filters: initialFilters });
  const [handledAddress, setHandledAddress] = useState(startAddress);
  if (startAddress !== handledAddress) {
    setHandledAddress(startAddress);
    setFilters(initialFilters);
    setCareId(initialCareId ?? CARE_IDS_BY_TYPE[doctorType][0]);
    setPopupOpen(false);
    setMoreFiltersOpen(false);
  }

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

  // Chat column (big screens): sets the list and map to FastSerial AI's choices in its answer, and shows the
  // list from the top. Also used by "See kidney doctors", e.g. after the patient changed filters by hand.
  // The address is replaced, not added, so the back button doesn't step through every answer.
  function applyAgentAnswer(answer: AgentAnswer) {
    if (!answer.doctorType) return;
    if (answer.doctorType === doctorType) {
      setFilters(answer.filters);
      setCareId(answer.careId ?? CARE_IDS_BY_TYPE[doctorType][0]);
    }
    router.replace(listAddress({ doctorType: answer.doctorType, careId: answer.careId, filters: answer.filters }), { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Opens the pop-up for a doctor, on a picked day or with no day picked yet
  function openDoctor(doctorId: string, dayOffset: number | null) {
    setPopupDoctorId(doctorId);
    setPopupDay(dayOffset);
    setPopupOpen(true);
  }

  return (
    // Tablets and computers: --top-bar = the height of the top bar, which the map and the filters stay under;
    // --gap = the space around and between the panels
    <main className="pb-28 md:pb-0 md:[--gap:16px] md:[--top-bar:76px] xl:[--gap:20px]">
      <TopBar doctorType={doctorType} searchText={searchText} />

      <div className="md:flex md:items-start md:gap-(--gap) md:px-(--gap)">
        {wide && (
          <aside aria-label={words.map.label} className={`bg-[#f2f1ef] shadow-map ring-[1.5px] ring-edge-strong ${SIDE_PANEL}`}>
            <MapPanel
              doctors={liveDoctors}
              shownDoctors={shownDoctors}
              days={popupDays}
              onOpenDoctor={(doctorId) => openDoctor(doctorId, null)}
            />
          </aside>
        )}

        <div className={`md:flex-none md:pb-(--gap) ${LIST_COLUMN_WIDTH}`}>
          {emergencyMessage && (
            <div className="bg-white px-4 pb-3 md:bg-transparent md:px-0 md:pt-(--gap) md:pb-0">
              <EmergencyBox message={emergencyMessage} />
            </div>
          )}

          {/* Above the floating buttons and the top bar, so an open Date / Time / Distance panel covers them.
              Tablets and computers: a little wider than the cards, so their edges don't show beside it while they scroll under it */}
          <div className="sticky top-0 z-30 border-y border-line-soft bg-white md:top-(--top-bar) md:-mx-1 md:border-0 md:bg-backdrop md:px-1 md:pt-[calc(var(--gap)_-_10px)]">
            <FilterRow filters={filters} onChange={setFilters} onOpenMore={() => setMoreFiltersOpen(true)} />
          </div>

          <div className="pt-4">
            <h1 className="px-4 pb-3 text-2xl font-semibold tracking-tight">{words.results.count(shownDoctors.length, doctorType)}</h1>
            {/* A new address makes a new row, so it slides to FastSerial AI's pick */}
            <CareChips key={startAddress} doctorType={doctorType} selected={careId} onSelect={setCareId} />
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
            <div className="border-t border-line-soft md:flex md:flex-col md:gap-2 md:border-0">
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
            <div className="mx-4 mt-2 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center md:mx-0 md:rounded-[20px] md:border-edge-strong md:bg-white">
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

          {/* Floating "Map" and "AI Agent" buttons, side by side near the bottom of the screen.
              Tablets and computers: only "AI Agent" (the map is already showing), at the bottom of the list column.
              Big screens: neither (the map and the chat are both showing). */}
          <div className="pointer-events-none fixed inset-x-0 bottom-[max(20px,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-md justify-center gap-3 md:sticky md:mt-6 xl:hidden">
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] active:bg-black md:hidden"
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
        </div>

        {big && (
          <aside className={`shadow-panel ring-1 ring-edge ${SIDE_PANEL}`}>
            <ChatPanel current={{ doctorType, careId, filters }} onUseAnswer={applyAgentAnswer} />
          </aside>
        )}
      </div>

      <MapScreen
        open={mapOpen && !wide}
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
