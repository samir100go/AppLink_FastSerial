"use client";

/*
  "What brings you in?" — a swipeable row of reasons (High blood pressure,
  Palpitations...). Picking one changes the patient quote on every doctor card.
*/
import { CARE_IDS_BY_TYPE, type CareId, type DoctorType } from "@/data/doctorTypes";
import { words } from "@/data/words";

type CareChipsProps = {
  doctorType: DoctorType; // only this type of doctor's reasons are shown (e.g. heart reasons for heart doctors)
  selected: CareId;
  onSelect: (id: CareId) => void;
};

// Shows the question and the row of reason buttons
export function CareChips({ doctorType, selected, onSelect }: CareChipsProps) {
  return (
    <section className="pt-1 pb-3">
      <div className="px-4 pb-2 text-[13px] font-medium text-muted">{words.care.question}</div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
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
