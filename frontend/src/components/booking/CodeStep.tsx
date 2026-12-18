"use client";

/*
  A booking step where the patient types a code from an SMS: the FastSerial Plus code (typing it starts
  Plus), and later the pre-book only payment code (only if the server asks for one).
  Can show sentences under the box (e.g. "Typing this code starts FastSerial Plus: ৳97.30 …") and a
  pay button with its testing line and "Pay ৳X at the chamber".
  The box is set up so phones can offer the code from the SMS with one tap.
*/
import { useState } from "react";
import { BookingMessage } from "@/components/booking/BookingMessage";
import { PayButton } from "@/components/booking/PayButton";
import { codeBox, stepTitle } from "@/components/booking/bookingStyles";
import type { ProblemCode } from "@/lib/bookingApi";
import type { PayTexts } from "@/lib/offerTexts";

type CodeStepProps = {
  title: string;
  label: string; // read out for the box, e.g. "Sign-in code"
  texts: PayTexts; // the sentences, the button and its lines
  busy: boolean;
  problem: ProblemCode | null;
  onSubmit: (code: string) => void;
  onStartAgain: () => void; // for an expired code
  onPickAnotherDay: () => void; // for a day that filled up
};

// Codes are at least this many digits long; the button stays grey until then
const SHORTEST_CODE = 4;

// Shows the code box, the sentences, any problem, and the button
export function CodeStep({ title, label, texts, busy, problem, onSubmit, onStartAgain, onPickAnotherDay }: CodeStepProps) {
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

      {texts.lines.map((line) => (
        <p key={line} className="m-0 text-[14.5px] leading-snug">
          {line}
        </p>
      ))}

      {problem && <BookingMessage problem={problem} onStartAgain={onStartAgain} onPickAnotherDay={onPickAnotherDay} />}

      <PayButton
        type="submit"
        text={texts.button}
        note={texts.buttonNote}
        atChamber={texts.atChamber}
        busy={busy}
        disabled={code.length < SHORTEST_CODE}
      />
    </form>
  );
}
