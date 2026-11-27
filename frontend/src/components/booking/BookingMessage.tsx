/*
  The problem message on a booking step (e.g. "That code isn't right. Try again."),
  with a "Start again" button for an expired code, or "Pick another day" when the day can't be booked.
*/
import { words } from "@/data/words";
import type { ProblemCode } from "@/lib/bookingApi";

type BookingMessageProps = {
  problem: ProblemCode;
  onStartAgain?: () => void;
  onPickAnotherDay?: () => void;
};

const DAY_PROBLEMS: ProblemCode[] = ["day_full", "day_closed", "bad_day"];

// Shows the message, plus the button that helps the patient move on (if there is one)
export function BookingMessage({ problem, onStartAgain, onPickAnotherDay }: BookingMessageProps) {
  const text = problem === "signed_out" ? words.booking.signInAgain : words.booking.errors[problem];
  const showStartAgain = problem === "code_expired" && onStartAgain;
  const showPickAnotherDay = DAY_PROBLEMS.includes(problem) && onPickAnotherDay;

  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-xl bg-brand-soft px-3.5 py-3 text-[14px] leading-snug text-brand-ink">
      <span>{text}</span>
      {showStartAgain && (
        <button type="button" onClick={onStartAgain} className="min-h-10 rounded-full border border-brand bg-white px-4 font-semibold">
          {words.booking.startAgain}
        </button>
      )}
      {showPickAnotherDay && (
        <button type="button" onClick={onPickAnotherDay} className="min-h-10 rounded-full border border-brand bg-white px-4 font-semibold">
          {words.booking.pickAnotherDay}
        </button>
      )}
    </div>
  );
}
