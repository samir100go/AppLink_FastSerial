/*
  Remembers where the patient is in a booking (which step, the number, the offers shown, the booking id…),
  saved on the phone for a few minutes, so a page reload while reading the SMS code carries on.
  Split out of useBooking.ts on 9 Dec (two-offer booking, step 1), so each file does one job.
*/
import type { OfferId, OffersAnswer } from "@/lib/bookingApi";

// Every step, in order: number → offer cards → Plus code (Plus), member screen (a Plus member) or
// pre-book only pay screen (+ a payment code only if the server asks) → waiting → serial
const STEPS = ["phone", "offers", "plusCode", "member", "prebookPay", "prebookCode", "waiting", "done"] as const;
export type BookingStep = (typeof STEPS)[number];

export type Progress = {
  step: BookingStep;
  signInId?: string;
  phone?: string; // the number the patient typed or chose (01XXXXXXXXX)
  maskedPhone?: string; // e.g. "019•••••678"
  offers?: OffersAnswer; // what the server offered on the choice screen (or the member offer)
  chosen?: OfferId; // the offer being booked: "plus", "member" or "prebook"
  bookingId?: string;
  bookingPass?: string; // pre-book only: the one-time pass for asking about this booking (no sign-in)
  serialNumber?: number;
  payAtChamber?: number; // what's left to pay at the chamber, from the server
  sms?: boolean; // whether the serial was also sent by SMS
  savedAt: number; // when this step started (for throwing away old progress)
};

export type NextProgress = Omit<Progress, "savedAt">;

// Codes are valid for 5 minutes, so older unfinished progress is thrown away; a finished booking is kept for an hour
const UNFINISHED_LIFETIME_MS = 5 * 60_000;
const FINISHED_LIFETIME_MS = 60 * 60_000;

// The name the progress is saved under, one per doctor and day
function storageName(doctorId: string, date: string) {
  return `fastserial-booking:${doctorId}:${date}`;
}

// Reads the saved progress for this doctor and day, if it's recent enough
function loadProgress(doctorId: string, date: string): Progress | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageName(doctorId, date)) ?? "null") as Progress | null;
    // Progress saved by an older version of the booking page (e.g. the ৳2 "confirm" step) is ignored
    if (!saved || !STEPS.includes(saved.step)) return null;
    const lifetime = saved.step === "done" ? FINISHED_LIFETIME_MS : UNFINISHED_LIFETIME_MS;
    return Date.now() - saved.savedAt < lifetime ? saved : null;
  } catch {
    return null;
  }
}

// Saves the progress for this doctor and day
export function saveProgress(doctorId: string, date: string, progress: Progress) {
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

// Where to start: carry on from saved progress, otherwise the number screen (the user's choice: ask every time)
export function firstProgress(doctorId: string, date: string): Progress {
  return loadProgress(doctorId, date) ?? { step: "phone", savedAt: Date.now() };
}
