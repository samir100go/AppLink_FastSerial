"use client";

/*
  Booking step 1 (first time only): the patient types their Banglalink number,
  and we text them a sign-in code.
*/
import { useState } from "react";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { primaryButton, stepHint, stepTitle, textBox } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { ProblemCode } from "@/lib/bookingApi";

type PhoneStepProps = {
  busy: boolean;
  problem: ProblemCode | null;
  onSend: (typedNumber: string) => void;
};

// Shows the number box and the "Send code" button
export function PhoneStep({ busy, problem, onSend }: PhoneStepProps) {
  const [typed, setTyped] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(typed);
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <h2 className={stepTitle}>{words.booking.phoneTitle}</h2>
        <p className={stepHint}>{words.booking.phoneHint}</p>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-muted">{words.booking.phoneLabel}</span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder={words.booking.phonePlaceholder}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className={textBox}
        />
      </label>

      {problem && <BookingMessage problem={problem} />}

      <button type="submit" disabled={busy || typed.trim() === ""} className={primaryButton}>
        {busy ? words.booking.wait : words.booking.sendCode}
      </button>
    </form>
  );
}
