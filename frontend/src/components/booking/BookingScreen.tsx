"use client";

/*
  The booking page frame: the top bar (back arrow + title), the "Dr. Nusrat Jahan · Sat 28 Nov"
  line, and whichever booking step the patient is on. The day comes from the web address
  (e.g. "?date=2026-11-28") and is checked first (closed or past days can't be booked).
*/
import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { CodeStep } from "@/components/booking/CodeStep";
import { ConfirmStep } from "@/components/booking/ConfirmStep";
import { DoneStep } from "@/components/booking/DoneStep";
import { PhoneStep } from "@/components/booking/PhoneStep";
import { WaitingStep } from "@/components/booking/WaitingStep";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { cameFromInsideApp, noteBookingFinished } from "@/lib/appHistory";
import type { ProblemCode } from "@/lib/bookingApi";
import { formatDateText, parseDateText } from "@/lib/days";
import { browseAddress } from "@/lib/listAddress";
import { clearBookingProgress, useBooking } from "@/lib/useBooking";
import { useInBrowser } from "@/lib/useInBrowser";
import { useToday } from "@/lib/useToday";

// How far ahead a serial can be booked (the doctor pop-up shows 2 weeks)
const DAYS_AHEAD = 14;

type FlowProps = {
  doctor: Doctor;
  date: string;
  dayLabel: string;
  onLeave: () => void;
  onFinish: () => void;
};

// Checks the day: gives a problem code if it can't be booked (not a real date, in the past, too far ahead, or closed)
function dayProblem(doctor: Doctor, date: string, today: Date): ProblemCode | null {
  const day = parseDateText(date);
  if (!day) return "bad_day";
  const daysAway = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (daysAway < 0 || daysAway >= DAYS_AHEAD) return "bad_day";
  if (doctor.offDays.includes(day.getDay())) return "day_closed";
  return null;
}

// The frame around every step: top bar and the doctor/day line
function Frame({ title, showBack, onBack, subtitle, children }: { title: string; showBack: boolean; onBack: () => void; subtitle: string; children: ReactNode }) {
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
      <div className="border-b border-line-soft bg-quote px-4 py-2.5 text-[13.5px] font-medium text-body">{subtitle}</div>
      <div className="px-4 pt-5">{children}</div>
    </main>
  );
}

// The booking steps themselves (only shown on the phone, once the day is known to be bookable)
function BookingFlow({ doctor, date, dayLabel, onLeave, onFinish }: FlowProps) {
  const booking = useBooking(doctor.id, date);
  const done = booking.step === "done";

  return (
    <Frame title={done ? words.booking.doneTitle : words.booking.title} showBack={!done} onBack={onLeave} subtitle={`${doctor.name} · ${dayLabel}`}>
      {booking.step === "phone" && (
        <PhoneStep
          busy={booking.busy}
          problem={booking.problem}
          savedPhone={booking.savedPhone}
          onSend={booking.sendCode}
          onContinueSaved={booking.continueWithSaved}
        />
      )}
      {booking.step === "signInCode" && (
        <CodeStep
          key="sign-in"
          title={words.booking.signInCodeTitle(booking.maskedPhone)}
          label={words.booking.signInCodeLabel}
          buttonText={words.booking.signIn}
          busy={booking.busy}
          problem={booking.problem}
          onSubmit={booking.checkSignIn}
          onStartAgain={booking.startAgain}
        />
      )}
      {booking.step === "confirm" && (
        <ConfirmStep doctor={doctor} dayLabel={dayLabel} busy={booking.busy} problem={booking.problem} onPay={booking.pay} onPickAnotherDay={onLeave} />
      )}
      {booking.step === "payCode" && (
        <CodeStep
          key="payment"
          title={words.booking.payCodeTitle}
          label={words.booking.payCodeLabel}
          buttonText={words.booking.confirmPayment}
          busy={booking.busy}
          problem={booking.problem}
          onSubmit={booking.checkPayment}
          onStartAgain={booking.startAgain}
        />
      )}
      {booking.step === "waiting" && <WaitingStep stillWaiting={booking.stillWaiting} />}
      {done && <DoneStep doctor={doctor} dayLabel={dayLabel} serialNumber={booking.serialNumber} amountPaid={booking.amount} onDone={onFinish} />}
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

  // Back arrow (or "Pick another day"): forget this booking's progress and go back to the doctor pop-up
  // (or to the doctor list if the page was opened straight from a link)
  function leave() {
    clearBookingProgress(doctor.id, date);
    if (cameFromInsideApp()) router.back();
    else router.push(browseAddress(doctor.doctorType));
  }

  // "Done": same as leaving, plus a note so the doctor list closes the pop-up and refreshes the "N left" numbers
  function finish() {
    noteBookingFinished();
    leave();
  }

  if (!inBrowser || !today) {
    return (
      <Frame title={words.booking.title} showBack onBack={leave} subtitle={`${doctor.name} · ${dayLabel}`}>
        <p className="m-0 text-[14px] text-muted">{words.booking.loading}</p>
      </Frame>
    );
  }

  const problem = dayProblem(doctor, date, today);
  if (problem) {
    return (
      <Frame title={words.booking.title} showBack onBack={leave} subtitle={`${doctor.name} · ${dayLabel}`}>
        <BookingMessage problem={problem} onPickAnotherDay={leave} />
      </Frame>
    );
  }

  return <BookingFlow doctor={doctor} date={date} dayLabel={dayLabel} onLeave={leave} onFinish={finish} />;
}
