"use client";

/*
  "What brings you in?" — a swipeable row of reasons (High blood pressure,
  Palpitations...). Picking one changes the patient quote on every doctor card.
  When the list opens with a reason already picked (e.g. by FastSerial AI), the row slides
  sideways so that reason is in view.
*/
import { useEffect, useRef } from "react";
import { CARE_IDS_BY_TYPE, type CareId, type DoctorType } from "@/data/doctorTypes";
import { words } from "@/data/words";

type CareChipsProps = {
  doctorType: DoctorType; // only this type of doctor's reasons are shown (e.g. heart reasons for heart doctors)
  selected: CareId;
  onSelect: (id: CareId) => void;
};

// Shows the question and the row of reason buttons
export function CareChips({ doctorType, selected, onSelect }: CareChipsProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  // On opening: slides the row (sideways only, the page doesn't move) so the picked reason is in the middle
  useEffect(() => {
    const row = rowRef.current;
    const picked = row?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (!row || !picked) return;
    // Measured from the row itself: on computers the row doesn't start at the left edge of the page
    const fromRowStart = picked.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    row.scrollLeft = fromRowStart - (row.clientWidth - picked.offsetWidth) / 2;
    // Only when the row first appears: later picks are made by the patient, who can already see them
  }, []);

  return (
    <section className="pt-1 pb-3">
      <div className="px-4 pb-2 text-[13px] font-medium text-muted">{words.care.question}</div>
      <div ref={rowRef} className="no-scrollbar soft-ends flex gap-2 overflow-x-auto px-4">
        {CARE_IDS_BY_TYPE[doctorType].map((id) => {
          const isSelected = id === selected;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(id)}
              className={`flex-none rounded-xl border px-4 py-2.5 text-[14px] whitespace-nowrap ${
                isSelected ? "border-ink bg-ink text-white" : "border-line bg-white"
              }`}
            >
              {words.care.reasons[id]}
            </button>
          );
        })}
      </div>
    </section>
  );
}
