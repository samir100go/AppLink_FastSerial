"use client";

/*
  Booking step 1 (every booking): the patient's Banglalink number.
  First time on this phone: a number box and "Continue". After that: "Continue with 01912345678"
  (the number this phone signed in with) or "Use a different number", which opens the number box.
  No code is sent from here any more and there's no grey line under the title (two-offer booking,
  9 Dec): the offer cards come next, and a sign-in code is only sent if the patient picks Plus.
*/
import { useState } from "react";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { primaryButton, stepTitle, textBox } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { ProblemCode } from "@/lib/bookingApi";

type PhoneStepProps = {
  busy: boolean;
  problem: ProblemCode | null;
  savedPhone: string | null; // the number this phone signed in with last time, or null
  onContinue: (typedNumber: string) => void;
  onContinueSaved: () => void;
  onPickAnotherDay: () => void; // for a day that filled up or closed
};

// The small text-style button under the main button ("Use a different number" / "Use … instead")
const linkButton = "self-center px-2 py-2 text-[15px] font-medium text-brand underline underline-offset-4";

// Shows "Continue with …" for the saved number, or the number box and "Continue"
export function PhoneStep({ busy, problem, savedPhone, onContinue, onContinueSaved, onPickAnotherDay }: PhoneStepProps) {
  const [typed, setTyped] = useState("");
  const [typingNew, setTypingNew] = useState(false); // true after "Use a different number"
  const showSaved = savedPhone !== null && !typingNew;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (showSaved) onContinueSaved();
        else onContinue(typed);
      }}
      className="flex flex-col gap-4"
    >
      <h2 className={stepTitle}>{words.booking.phoneTitle}</h2>

      {showSaved ? (
        <>
          <button type="submit" disabled={busy} className={`${primaryButton} flex items-center justify-center gap-2`}>
            {words.booking.continueWith(savedPhone)}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
          {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}
          <button type="button" onClick={() => setTypingNew(true)} className={linkButton}>
            {words.booking.useDifferentNumber}
          </button>
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-muted">{words.booking.phoneLabel}</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              autoFocus={typingNew}
              placeholder={words.booking.phonePlaceholder}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className={textBox}
            />
          </label>

          {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}

          <button type="submit" disabled={busy || typed.trim() === ""} className={primaryButton}>
            {busy ? words.booking.wait : words.booking.continue}
          </button>
          {savedPhone && (
            <button type="button" onClick={() => setTypingNew(false)} className={linkButton}>
              {words.booking.useSavedInstead(savedPhone)}
            </button>
          )}
        </>
      )}
    </form>
  );
}
