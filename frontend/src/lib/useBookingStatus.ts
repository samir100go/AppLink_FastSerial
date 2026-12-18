/*
  While a booking is waiting for Banglalink, keeps asking our server "is it confirmed yet?":
  every 2 seconds, then every 10 seconds after the first minute (real Applink can take up to
  about 3 minutes to start FastSerial Plus). Split out of useBooking.ts on 9 Dec.
*/
import { useEffect, useRef } from "react";
import { BookingProblem, getBookingStatus } from "@/lib/bookingApi";

const ASK_OFTEN_MS = 2_000;
const ASK_LESS_MS = 10_000;
const STILL_WAITING_AFTER_MS = 60_000;

type ConfirmedAnswer = { serialNumber?: number; payAtChamber?: number; sms?: boolean };

// What to do when the server answers (kept fresh on every render, without restarting the asking)
export type StatusHandlers = {
  onConfirmed: (answer: ConfirmedAnswer) => void;
  onFailed: (error: string | undefined) => void;
  onSignedOut: () => void;
  onStillWaiting: () => void; // after a minute: shows the "still waiting" note
};

// Asks about `bookingId` (with `pass`: the sign-in pass, or pre-book only's booking pass) until it's
// confirmed or failed; does nothing while `bookingId` is null
export function useBookingStatus(bookingId: string | null, pass: string | null, handlers: StatusHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!bookingId) return;
    const startedAt = Date.now();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    // Asks once, then plans the next ask
    async function askAgain() {
      try {
        if (!pass) throw new BookingProblem("signed_out");
        const answer = await getBookingStatus(pass, bookingId!);
        if (stopped) return;
        if (answer.status === "confirmed") return handlersRef.current.onConfirmed(answer);
        if (answer.status === "failed") return handlersRef.current.onFailed(answer.error);
      } catch (error) {
        if (stopped) return;
        if (error instanceof BookingProblem && error.code === "signed_out") return handlersRef.current.onSignedOut();
        // any other hiccup (e.g. a moment without internet): simply ask again later
      }
      const waited = Date.now() - startedAt;
      if (waited >= STILL_WAITING_AFTER_MS) handlersRef.current.onStillWaiting();
      timer = setTimeout(askAgain, waited >= STILL_WAITING_AFTER_MS ? ASK_LESS_MS : ASK_OFTEN_MS);
    }

    timer = setTimeout(askAgain, ASK_OFTEN_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [bookingId, pass]);
}
