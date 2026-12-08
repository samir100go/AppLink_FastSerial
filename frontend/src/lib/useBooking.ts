/*
  The booking "brain": which step the patient is on (phone number → sign-in code →
  confirm → waiting → done; a payment code step only if the server asks for one, since
  real Applink takes the money at the "Pay" tap), what each button does, and the problem
  message to show. Progress is saved on the phone for a few minutes, so if the page
  reloads while the patient reads the SMS code, they carry on where they were.
*/
import { useCallback, useEffect, useState } from "react";
import { words } from "@/data/words";
import {
  BookingProblem,
  checkPaymentCode,
  checkSignInCode,
  failedBookingProblem,
  getBookingStatus,
  sendSignInCode,
  startPayment,
  type ProblemCode,
} from "@/lib/bookingApi";
import { maskPhoneNumber, tidyPhoneNumber } from "@/lib/phoneNumber";
import { forgetPass, getSavedPass, getSavedPhone, savePass } from "@/lib/signInPass";

export type BookingStep = "phone" | "signInCode" | "confirm" | "payCode" | "waiting" | "done";

type Progress = {
  step: BookingStep;
  signInId?: string;
  phone?: string; // the number a sign-in code was sent to (saved with the pass once the code is right)
  maskedPhone?: string; // e.g. "019•••••678"
  bookingId?: string;
  amount?: number; // the booking fee the server charged, in Taka
  serialNumber?: number;
  savedAt: number; // when this step started (for throwing away old progress)
};

type NextProgress = Omit<Progress, "savedAt">;

// Codes are valid for 5 minutes, so older unfinished progress is thrown away; a finished booking is kept for an hour
const UNFINISHED_LIFETIME_MS = 5 * 60_000;
const FINISHED_LIFETIME_MS = 60 * 60_000;
// While waiting for Banglalink: ask every 2 seconds, then every 10 seconds after the first minute
const ASK_OFTEN_MS = 2_000;
const ASK_LESS_MS = 10_000;
const STILL_WAITING_AFTER_MS = 60_000;

// The name the progress is saved under, one per doctor and day
function storageName(doctorId: string, date: string) {
  return `fastserial-booking:${doctorId}:${date}`;
}

// Reads the saved progress for this doctor and day, if it's recent enough
function loadProgress(doctorId: string, date: string): Progress | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageName(doctorId, date)) ?? "null") as Progress | null;
    if (!saved) return null;
    const lifetime = saved.step === "done" ? FINISHED_LIFETIME_MS : UNFINISHED_LIFETIME_MS;
    return Date.now() - saved.savedAt < lifetime ? saved : null;
  } catch {
    return null;
  }
}

// Saves the progress for this doctor and day
function saveProgress(doctorId: string, date: string, progress: Progress) {
  try {
    window.sessionStorage.setItem(storageName(doctorId, date), JSON.stringify(progress));
  } catch {
    // storage switched off: a reload would simply start again
  }
}

// Forgets the progress for this doctor and day (after "Done", or when the patient leaves)
export function clearBookingProgress(doctorId: string, date: string) {
  try {
    window.sessionStorage.removeItem(storageName(doctorId, date));
  } catch {
    // nothing to forget
  }
}

// The exact words on the number screen (title + grey line), sent with the sign-in code request:
// the server saves them as the patient's agreement record
function phoneScreenText(): string {
  return `${words.booking.phoneTitle}. ${words.booking.phoneHint}`;
}

// Where to start: carry on from saved progress, otherwise the number screen (the user's choice: ask every time)
function firstProgress(doctorId: string, date: string): Progress {
  return loadProgress(doctorId, date) ?? { step: "phone", savedAt: Date.now() };
}

// The booking flow for one doctor on one day (only use it on the phone, not on the server)
export function useBooking(doctorId: string, date: string) {
  const [progress, setProgress] = useState<Progress>(() => firstProgress(doctorId, date));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ProblemCode | null>(null);
  const [stillWaiting, setStillWaiting] = useState(false);
  // The number this phone signed in with last time (shown as "Continue with 01912345678"), or null
  const [savedPhone, setSavedPhone] = useState<string | null>(() => getSavedPhone());

  // Moves to another step, saves it, and clears any old problem message
  const goTo = useCallback(
    (next: NextProgress) => {
      const saved = { ...next, savedAt: Date.now() };
      saveProgress(doctorId, date, saved);
      setProgress(saved);
      setProblem(null);
      setStillWaiting(false);
    },
    [doctorId, date],
  );

  // Sends the patient back to the phone screen when their saved sign-in is no longer valid
  const signInAgain = useCallback(() => {
    forgetPass();
    setSavedPhone(null);
    goTo({ step: "phone" });
    setProblem("signed_out");
  }, [goTo]);

  // Runs one request to the server: shows "Please wait…" meanwhile, and turns problems into messages
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch (error) {
      const code = error instanceof BookingProblem ? error.code : "unknown";
      if (code === "signed_out") signInAgain();
      else setProblem(code);
    } finally {
      setBusy(false);
    }
  }

  // Gives the saved sign-in pass, or stops with "signed out" if there isn't one
  function requirePass(): string {
    const pass = getSavedPass();
    if (!pass) throw new BookingProblem("signed_out");
    return pass;
  }

  // Phone screen: checks the number; the number this phone already signed in with goes straight
  // to the confirm screen (no new SMS), any other number gets a sign-in code
  function sendCode(typed: string) {
    const phone = tidyPhoneNumber(typed);
    if (!phone) {
      setProblem("bad_number");
      return;
    }
    if (phone === savedPhone && getSavedPass()) {
      goTo({ step: "confirm" });
      return;
    }
    run(async () => {
      const { signInId } = await sendSignInCode(phone, phoneScreenText());
      goTo({ step: "signInCode", signInId, phone, maskedPhone: maskPhoneNumber(phone) });
    });
  }

  // Phone screen: "Continue with 01912345678" — books with the saved sign-in, no new code
  function continueWithSaved() {
    if (savedPhone && getSavedPass()) goTo({ step: "confirm" });
    else signInAgain();
  }

  // Sign-in code screen: checks the code, remembers the pass and its number, then shows the confirm screen
  function checkSignIn(code: string) {
    run(async () => {
      const { pass } = await checkSignInCode(progress.signInId ?? "", code);
      savePass(pass, progress.phone);
      setSavedPhone(progress.phone ?? null);
      goTo({ step: "confirm" });
    });
  }

  // Confirm screen: starts the ৳2 payment. Real Applink takes the money at this tap, so the patient goes
  // straight to "Confirming your payment…"; the payment code screen only shows if the server asks for a code
  function pay() {
    run(async () => {
      const { bookingId, amount, needsCode } = await startPayment(requirePass(), doctorId, date);
      goTo({ step: needsCode === false ? "waiting" : "payCode", bookingId, amount });
    });
  }

  // Payment code screen (only when the server asked for a code): checks the code; the serial is either ready or we wait for Banglalink
  function checkPayment(code: string) {
    run(async () => {
      const answer = await checkPaymentCode(requirePass(), progress.bookingId ?? "", code);
      const { bookingId, amount } = progress;
      if (answer.status === "confirmed") goTo({ step: "done", bookingId, amount, serialNumber: answer.serialNumber });
      else goTo({ step: "waiting", bookingId, amount });
    });
  }

  // After an expired code: back to the phone screen (sign-in) or the confirm screen (payment)
  function startAgain() {
    goTo({ step: progress.step === "signInCode" ? "phone" : "confirm" });
  }

  // While waiting: keeps asking the server until Banglalink confirms (or the payment fails)
  const { step, bookingId, amount } = progress;
  useEffect(() => {
    if (step !== "waiting" || !bookingId) return;
    const startedAt = Date.now();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    // Asks once, then plans the next ask
    async function askAgain() {
      try {
        const pass = getSavedPass();
        if (!pass) throw new BookingProblem("signed_out");
        const answer = await getBookingStatus(pass, bookingId!);
        if (stopped) return;
        if (answer.status === "confirmed") {
          goTo({ step: "done", bookingId, amount, serialNumber: answer.serialNumber });
          return;
        }
        if (answer.status === "failed") {
          goTo({ step: "confirm" });
          setProblem(failedBookingProblem(answer.error));
          return;
        }
      } catch (error) {
        if (stopped) return;
        if (error instanceof BookingProblem && error.code === "signed_out") {
          signInAgain();
          return;
        }
        // any other hiccup (e.g. a moment without internet): simply ask again later
      }
      const waited = Date.now() - startedAt;
      if (waited >= STILL_WAITING_AFTER_MS) setStillWaiting(true);
      timer = setTimeout(askAgain, waited >= STILL_WAITING_AFTER_MS ? ASK_LESS_MS : ASK_OFTEN_MS);
    }

    timer = setTimeout(askAgain, ASK_OFTEN_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [step, bookingId, amount, goTo, signInAgain]);

  return {
    step: progress.step,
    maskedPhone: progress.maskedPhone ?? "",
    savedPhone,
    amount: progress.amount,
    serialNumber: progress.serialNumber,
    busy,
    problem,
    stillWaiting,
    sendCode,
    continueWithSaved,
    checkSignIn,
    pay,
    checkPayment,
    startAgain,
  };
}
