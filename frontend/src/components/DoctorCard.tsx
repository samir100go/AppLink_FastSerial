"use client";

/*
  One doctor in the list: name block, the next 6 days, and a patient quote.
  Tapping the card opens the doctor pop-up; tapping a day opens it on that day.
  Phones: full-width rows with a line between them. Tablets and computers: separate rounded cards.
*/
import { DayBoxes } from "@/components/DayBoxes";
import { DoctorSummary } from "@/components/DoctorSummary";
import { PatientQuote } from "@/components/PatientQuote";
import type { CareId, Doctor } from "@/data/doctorTypes";
import type { DayInfo } from "@/lib/days";

type DoctorCardProps = {
  doctor: Doctor;
  days: DayInfo[];
  careId: CareId;
  onOpen: (dayOffset: number | null) => void; // null = opened without picking a day
};

// Shows one doctor's card in the list
export function DoctorCard({ doctor, days, careId, onOpen }: DoctorCardProps) {
  return (
    <article className="relative border-b border-line-soft bg-white px-4 py-5 md:overflow-hidden md:rounded-[20px] md:border md:border-edge md:shadow-card">
      {/* An invisible button covering the whole card, so tapping anywhere opens the pop-up */}
      <button
        type="button"
        onClick={() => onOpen(null)}
        aria-label={doctor.name}
        className="absolute inset-0 z-0 active:bg-quote/60"
      />

      {/* The visible content sits on top; only the day boxes catch their own taps */}
      <div className="pointer-events-none relative z-10 flex flex-col gap-4">
        <DoctorSummary doctor={doctor} />
        {/* Tapping a full/closed day (or the gap between boxes) just opens the pop-up */}
        <div className="pointer-events-auto" onClick={() => onOpen(null)}>
          <DayBoxes doctor={doctor} days={days} selectedOffset={null} onPick={(offset) => onOpen(offset)} />
        </div>
        <PatientQuote doctor={doctor} careId={careId} />
      </div>
    </article>
  );
}
