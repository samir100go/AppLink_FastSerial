"use client";

/*
  The "More filters" panel: Fee range and "Female doctor only".
  Changes apply straight away; the bottom button shows how many doctors match.
*/
import { BottomSheet } from "@/components/BottomSheet";
import { words } from "@/data/words";
import { FEE_OPTIONS, type FeeOption, type Filters } from "@/lib/filters";

type MoreFiltersSheetProps = {
  open: boolean;
  onClose: () => void;
  filters: Filters;
  onChange: (next: Filters) => void;
  matchingCount: number;
};

// The slide-up panel with the extra filters
export function MoreFiltersSheet({ open, onClose, filters, onChange, matchingCount }: MoreFiltersSheetProps) {
  const feeChoices: (FeeOption | null)[] = [null, ...(Object.keys(FEE_OPTIONS) as FeeOption[])];

  // Puts both extra filters back to "off"
  function clearExtras() {
    onChange({ ...filters, fee: null, femaleOnly: false });
  }

  const footer = (
    <div className="flex items-center gap-3">
      <button type="button" onClick={clearExtras} className="min-h-12 px-2 text-[14px] font-medium text-muted underline underline-offset-4">
        {words.filters.clear}
      </button>
      <button
        type="button"
        onClick={onClose}
        className="min-h-12 flex-1 rounded-xl bg-brand text-[15px] font-semibold text-white active:bg-brand-dark"
      >
        {words.filters.show(matchingCount)}
      </button>
    </div>
  );

  return (
    <BottomSheet name="more-filters" label={words.filters.more} open={open} onClose={onClose} footer={footer}>
      <div className="px-4 pb-6">
        <div className="pb-4 text-lg font-semibold">{words.filters.more}</div>

        <div className="pb-2 text-[14px] font-semibold">{words.filters.feeRange}</div>
        <div className="flex flex-wrap gap-2">
          {feeChoices.map((choice) => {
            const isChosen = filters.fee === choice;
            return (
              <button
                key={choice ?? "any"}
                type="button"
                onClick={() => onChange({ ...filters, fee: choice })}
                className={`min-h-10 rounded-full border px-4 text-[13.5px] ${
                  isChosen ? "border-ink bg-ink text-white" : "border-line bg-white"
                }`}
              >
                {choice ? words.filters.feeOptions[choice] : words.filters.any}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={filters.femaleOnly}
          onClick={() => onChange({ ...filters, femaleOnly: !filters.femaleOnly })}
          className="mt-6 flex w-full items-center justify-between gap-4 border-t border-line-soft pt-5 text-left"
        >
          <span className="flex flex-col">
            <span className="text-[14px] font-semibold">{words.filters.femaleOnly}</span>
            <span className="text-[13px] text-muted">{words.filters.femaleOnlyHint}</span>
          </span>
          <span
            className={`relative h-7 w-12 flex-none rounded-full transition-colors ${filters.femaleOnly ? "bg-brand" : "bg-line"}`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                filters.femaleOnly ? "translate-x-[22px]" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>
      </div>
    </BottomSheet>
  );
}
