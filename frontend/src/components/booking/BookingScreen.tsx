"use client";

/*
  The booking page frame: the top bar (back arrow + title), the doctor's full information and the
  "Sat 28 Nov · 5–9 PM" line (on every booking screen, so the patient always sees which doctor they're
  booking), and whichever booking step the patient is on. The day comes from the web address
  (e.g. "?date=2026-11-28") and is checked first (closed or past days can't be booked).
*/
import { useEffect, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { CodeStep } from "@/components/booking/CodeStep";
import { DoneStep } from "@/components/booking/DoneStep";
import { MemberStep } from "@/components/booking/MemberStep";
import { OfferChoiceStep } from "@/components/booking/OfferChoiceStep";
import { PhoneStep } from "@/components/booking/PhoneStep";
import { PrebookPayStep } from "@/components/booking/PrebookPayStep";
import { WaitingStep } from "@/components/booking/WaitingStep";
import { DoctorDetails } from "@/components/DoctorDetails";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { cameFromInsideApp, noteBookingFinished } from "@/lib/appHistory";
import type { ProblemCode } from "@/lib/bookingApi";
import { formatChamberHours, formatDateText, parseDateText } from "@/lib/days";
import { browseAddress } from "@/lib/listAddress";
import { clearBookingProgress } from "@/lib/bookingProgress";
import { paymentCodeTexts, plusCodeTexts } from "@/lib/offerTexts";
import { useBooking } from "@/lib/useBooking";
import { useBookingBackButton } from "@/lib/useBookingBackButton";
import { useInBrowser } from "@/lib/useInBrowser";
import { useToday } from "@/lib/useToday";

// How far ahead a serial can be booked (the doctor pop-up shows 2 weeks)
const DAYS_AHEAD = 14;

type FlowProps = {
  doctor: Doctor;
  date: string;
  dayLine: string; // e.g. "Sat 28 Nov · 5–9 PM"
  onLeave: (extraEntries: number) => void;
  onFinish: () => void;
};

type FrameProps = {
  title: string;
  showBack: boolean;
  onBack: () => void;
  doctor: Doctor;
  dayLine: string; // "Sat 28 Nov · 5–9 PM", or only the day if it can't be booked
  children: ReactNode;
};

// The screens that have an earlier booking screen ("back" goes there, not out of the booking)
const SCREENS_WITH_A_SCREEN_BEFORE = ["offers", "plusCode", "member", "prebookPay", "prebookCode"];

// Checks the day: gives a problem code if it can't be booked (not a real date, in the past, too far ahead, or closed)
function dayProblem(doctor: Doctor, date: string, today: Date): ProblemCode | null {
  const day = parseDateText(date);
  if (!day) return "bad_day";
  const daysAway = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (daysAway < 0 || daysAway >= DAYS_AHEAD) return "bad_day";
  if (doctor.offDays.includes(day.getDay())) return "day_closed";
  return null;
}

// The frame around every step: top bar, the doctor's full information and the day
function Frame({ title, showBack, onBack, doctor, dayLine, children }: FrameProps) {
  return (
    <main className="min-h-dvh bg-white pb-10">
      <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-line-soft bg-white px-2 py-2.5">
        {showBack ? (
          <button type="button" onClick={onBack} aria-label={words.booking.back} className="flex h-10 w-10 flex-none items-center justify-center rounded-full active:bg-quote">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        ) : (
          <span className="w-2" />
        )}
        <h1 className="m-0 text-[17px] font-semibold">{title}</h1>
      </header>
      <div className="py-4">
        <DoctorDetails doctor={doctor} />
      </div>
      {dayLine && <div className="border-y border-line-soft bg-quote px-4 py-2.5 text-[13.5px] font-medium text-body">{dayLine}</div>}
      <div className="px-4 pt-5">{children}</div>
    </main>
  );
}

// The booking steps themselves (only shown on the phone, once the day is known to be bookable)
function BookingFlow({ doctor, date, dayLine, onLeave, onFinish }: FlowProps) {
  const booking = useBooking(doctor.id, date);
  const done = booking.step === "done";
  const back = useBookingBackButton(SCREENS_WITH_A_SCREEN_BEFORE.includes(booking.step), booking.step, oneScreenBack);

  // Every new screen starts from the top, with the doctor in view (e.g. after scrolling down to "Choose pre-book")
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [booking.step]);

  // Leaves the whole booking (e.g. "Pick another day"), skipping the booking's own extra history entry
  function leaveBooking() {
    onLeave(back.prepareToLeave());
  }

  // "Back" (arrow or phone button): one screen back, or out of the booking from the number screen / while waiting
  function oneScreenBack() {
    if (!booking.stepBack()) leaveBooking();
  }

  return (
    <Frame title={done ? words.booking.doneTitle : words.booking.title} showBack={!done} onBack={back.pressBack} doctor={doctor} dayLine={dayLine}>
      {booking.step === "phone" && (
        <PhoneStep
          busy={booking.busy}
          problem={booking.problem}
          savedPhone={booking.savedPhone}
          onContinue={booking.continueWithNumber}
          onContinueSaved={booking.continueWithSaved}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "offers" && (
        <OfferChoiceStep
          offers={booking.offers}
          busy={booking.busy}
          problem={booking.problem}
          onChoose={booking.chooseOffer}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "plusCode" && booking.plusOffer && (
        <CodeStep
          key="plus-code"
          title={words.booking.signInCodeTitle(booking.maskedPhone)}
          label={words.booking.signInCodeLabel}
          texts={plusCodeTexts(booking.plusOffer)}
          busy={booking.busy}
          problem={booking.problem}
          onSubmit={booking.checkPlus}
          onStartAgain={booking.startAgain}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "member" && booking.memberOffer && (
        <MemberStep
          offer={booking.memberOffer}
          plusUntil={booking.plusUntil}
          busy={booking.busy}
          problem={booking.problem}
          onBook={booking.bookMember}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "prebookPay" && booking.prebookOffer && (
        <PrebookPayStep
          offer={booking.prebookOffer}
          maskedPhone={booking.maskedPhone}
          busy={booking.busy}
          problem={booking.problem}
          onPay={booking.payPrebook}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "prebookCode" && booking.prebookOffer && (
        <CodeStep
          key="payment-code"
          title={words.booking.payCodeTitle}
          label={words.booking.payCodeLabel}
          texts={paymentCodeTexts(booking.prebookOffer)}
          busy={booking.busy}
          problem={booking.problem}
          onSubmit={booking.checkPrebook}
          onStartAgain={booking.startAgain}
          onPickAnotherDay={leaveBooking}
        />
      )}
      {booking.step === "waiting" && (
        <WaitingStep
          title={booking.chosen === "plus" ? words.booking.plusWaitingTitle : words.booking.waitingTitle}
          hint={booking.chosen === "plus" ? words.booking.plusWaitingHint : undefined}
          stillWaiting={booking.stillWaiting}
        />
      )}
      {done && (
        <DoneStep
          serialNumber={booking.serialNumber}
          offer={booking.chosenOffer}
          payAtChamber={booking.payAtChamber}
          sms={booking.sms}
          onDone={onFinish}
        />
      )}
    </Frame>
  );
}

// The whole booking page for one doctor
export function BookingScreen({ doctor }: { doctor: Doctor }) {
  const router = useRouter();
  const date = useSearchParams().get("date") ?? "";
  const inBrowser = useInBrowser();
  const today = useToday();
  const dayLabel = formatDateText(date);
  const dayLine = `${dayLabel} · ${formatChamberHours(doctor.chamber)}`;

  // Leaving the booking (back from the number screen, "Pick another day", "Done"): forget this booking's
  // progress and go back to the doctor pop-up (or to the doctor list if the page was opened straight from a link).
  // `extraEntries`: the booking's own extra history entry to skip as well (see useBookingBackButton.ts)
  function leave(extraEntries = 0) {
    clearBookingProgress(doctor.id, date);
    if (cameFromInsideApp()) window.history.go(-(1 + extraEntries));
    else router.push(browseAddress(doctor.doctorType));
  }

  // "Done": same as leaving, plus a note so the doctor list closes the pop-up and refreshes the "N left" numbers
  function finish() {
    noteBookingFinished();
    leave();
  }

  if (!inBrowser || !today) {
    return (
      <Frame title={words.booking.title} showBack onBack={() => leave()} doctor={doctor} dayLine={dayLabel && dayLine}>
        <p className="m-0 text-[14px] text-muted">{words.booking.loading}</p>
      </Frame>
    );
  }

  const problem = dayProblem(doctor, date, today);
  if (problem) {
    return (
      <Frame title={words.booking.title} showBack onBack={() => leave()} doctor={doctor} dayLine={dayLabel}>
        <BookingMessage problem={problem} onPickAnotherDay={() => leave()} />
      </Frame>
    );
  }

  return <BookingFlow doctor={doctor} date={date} dayLine={dayLine} onLeave={leave} onFinish={finish} />;
}
