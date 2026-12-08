"use client";

/*
  A booking step where the patient types a code from an SMS. Used twice:
  the sign-in code and the payment code (only if the server asks for one: real Applink takes the money at "Pay").
  The box is set up so phones can offer the code from the SMS with one tap.
*/
import { useState } from "react";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { codeBox, primaryButton, stepTitle } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { ProblemCode } from "@/lib/bookingApi";

type CodeStepProps = {
  title: string;
  label: string; // read out for the box, e.g. "Payment code"
  buttonText: string;
  busy: boolean;
  problem: ProblemCode | null;
  onSubmit: (code: string) => void;
  onStartAgain: () => void; // for an expired code
};

// Codes are at least this many digits long; the button stays grey until then
const SHORTEST_CODE = 4;

// Shows the code box and its button
export function CodeStep({ title, label, buttonText, busy, problem, onSubmit, onStartAgain }: CodeStepProps) {
  const [code, setCode] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(code);
      }}
      className="flex flex-col gap-4"
    >
      <h2 className={stepTitle}>{title}</h2>

      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label={label}
        maxLength={8}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
        className={codeBox}
      />

      {problem && <BookingMessage problem={problem} onStartAgain={onStartAgain} />}

      <button type="submit" disabled={busy || code.length < SHORTEST_CODE} className={primaryButton}>
        {busy ? words.booking.wait : buttonText}
      </button>
    </form>
  );
}
