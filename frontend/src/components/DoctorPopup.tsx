"use client";

/*
  The doctor pop-up that slides up when you tap a doctor card.
  Shows full details, 2 weeks of days to swipe through, the chamber time
  for the picked day, reviews from patients who came with the same problem,
  a link to all reviews, and the "Get serial" button (opens the booking page for the picked day).
*/
import Link from "next/link";
import { BottomSheet } from "@/components/BottomSheet";
import { DayBoxes } from "@/components/DayBoxes";
import { DoctorSummary } from "@/components/DoctorSummary";
import { MatchingReviews } from "@/components/MatchingReviews";
import type { CareId, Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { formatChamberHours, getDayStatus, getLongDayLabel, getShortDayLabel, type DayInfo } from "@/lib/days";
import { noteInAppMove } from "@/lib/appHistory";

type DoctorPopupProps = {
  open: boolean;
  onClose: () => void;
  doctor: Doctor | null;
  days: DayInfo[];
  selectedOffset: number | null;
  onPickDay: (offset: number) => void;
  careId: CareId;
};

// The slide-up pop-up for one doctor
export function DoctorPopup({ open, onClose, doctor, days, selectedOffset, onPickDay, careId }: DoctorPopupProps) {
  const pickedDay = days.find((day) => day.offset === selectedOffset) ?? null;
  const pickedStatus = doctor && pickedDay ? getDayStatus(doctor, pickedDay) : null;
  // A serial can be booked once a day with free serials is picked
  const canBook = doctor && pickedDay && pickedStatus?.kind === "open";

  const footer = canBook ? (
    <Link
      href={`/doctors/${doctor.id}/book?date=${pickedDay.date}`}
      onClick={noteInAppMove}
      className="flex min-h-12 w-full items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white no-underline active:bg-brand-dark"
    >
      {words.popup.getSerialFor(getShortDayLabel(pickedDay))}
    </Link>
  ) : (
    <button type="button" disabled className="min-h-12 w-full rounded-xl bg-line text-[15px] font-semibold text-muted">
      {words.popup.pickFirst}
    </button>
  );

  return (
    <BottomSheet name="doctor" label={words.popup.label} open={open} onClose={onClose} tall footer={footer}>
      {doctor && (
        <div className="flex flex-col gap-5 pb-6">
          <div className="flex flex-col gap-3 px-4">
            <DoctorSummary doctor={doctor} large />
            <div className="text-[13.5px] leading-snug text-body">{doctor.address}</div>
            <div className="text-[13px] text-muted">{doctor.notes}</div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="px-4 text-[14px] font-semibold">{words.popup.pickDay}</div>
            <DayBoxes
              doctor={doctor}
              days={days}
              selectedOffset={selectedOffset}
              onPick={onPickDay}
              swipeable
              placeholderCount={8}
            />
            <div className="px-4 text-[13.5px]">
              {pickedDay && pickedStatus?.kind === "open" ? (
                <span>
                  <span className="font-semibold">{getLongDayLabel(pickedDay)}</span>
                  <span className="text-body">
                    {" "}
                    · {formatChamberHours(doctor.chamber)} · {words.days.left(pickedStatus.left)}
                  </span>
                </span>
              ) : (
                <span className="text-muted">{words.popup.pickHint}</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 px-4">
            <MatchingReviews doctor={doctor} careId={careId} />
            {/* Opens the doctor's reviews page, carrying the reason picked under "What brings you in?" */}
            <Link
              href={`/doctors/${doctor.id}/reviews?care=${careId}`}
              onClick={noteInAppMove}
              className="flex min-h-11 items-center self-start text-[14px] font-medium text-brand no-underline"
            >
              {words.popup.readAllReviews(doctor.reviewCount)} ›
            </Link>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
