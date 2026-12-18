// Cancel by SMS (the user's design, 18 Dec): a Plus or member patient texts "serial cancel 1" to 21213. The
// number comes from the second SMS after booking (1, 2, 3 ... per patient, never used again).
//   - Possible until the chamber opens on the day of the visit; the spot is free again at once, and the next
//     person to book gets the cancelled serial. Nothing is said about refunds yet (the user decides later).
//   - Without a number it cancels the patient's only upcoming booking; with several, we ask which one.
//   - Applink only passes on texts from people whose subscription is on.
// Called by the incoming-SMS receiver (applink/callbacks.ts).
import { config } from "../config.js";
import { isPracticeId, sendSms, toSubscriberAddress, withoutTel } from "../applink/client.js";
import type { IncomingSms } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { note } from "./http.js";
import { RateLimit } from "./limits.js";
import { toLocalNumber } from "./phone.js";
import { cancelInfoSms, cancelReplySms, dayLabel, type CancelResult } from "./smsTexts.js";

// At most 10 cancel texts per sender an hour get an answer (each answer is an SMS from us).
const textsPerSender = new RateLimit(10, 60);

// A serial that just became free because its booking was cancelled (waitlist.ts offers it to others).
export type FreedSerial = { doctorId: string; day: string; serialNumber: number };

// Reads a text like "serial cancel 1" or "serial switch 1": null = it isn't one; { number } = that booking;
// { number: null } = no number given; "unclear" = it starts like one but we can't read the rest, so nothing
// changes and we ask for the number. Big or small letters, "<space>" typed out, "#1", a full stop at the end
// and Bangla digits all work.
export function readNumberedText(message: unknown, word: "cancel" | "switch"): { number: number | null } | "unclear" | null {
  if (typeof message !== "string") return null;
  const tidy = message
    .replace(/<\s*space\s*>/gi, " ")
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/\s+/g, " ")
    .trim();
  if (!new RegExp(`^(serial ?)?${word}(?![a-z])`, "i").test(tidy)) return null;
  const match = new RegExp(`^(?:serial ?)?${word} ?#?(\\d{1,5})?[ .!]*$`, "i").exec(tidy);
  if (!match) return "unclear";
  return { number: match[1] ? Number(match[1]) : null };
}

// Whether a booking can still be cancelled: the chamber hasn't opened yet (Bangladesh time, UTC+6).
export function canStillCancel(day: string, chamberStart: number, now = Date.now()): boolean {
  return now < Date.parse(`${day}T00:00:00+06:00`) + chamberStart * 60 * 60_000;
}

// Finds the patient who sent a text, by their real number, or else by their hidden ID. In practice mode only
// practice patients are found (practice and real share one database), so a test can't change a real booking.
// Also used for reviews (reviews.ts) and the waitlist (waitlist.ts).
export async function senderOf(message: IncomingSms): Promise<string | null> {
  const phone = toLocalNumber(withoutTel(String(message.originalSourceAddress ?? "")));
  const bare = withoutTel(String(message.sourceAddress ?? ""));
  const query = db.from("patients").select("id, subscriber_id");
  const { data, error } = await (phone ? query.eq("phone", phone) : query.in("subscriber_id", [bare, `tel:${bare}`])).limit(1);
  failIfError(error, "find who sent a text");
  const patient = data?.[0] as { id: string; subscriber_id: string } | undefined;
  if (!patient || (config.applinkMode === "practice" && !isPracticeId(patient.subscriber_id))) return null;
  return patient.id;
}

// Cancels a patient's booking in the database, which checks everything in one go (see cancel_booking).
async function cancelBooking(patientId: string, number: number | null) {
  const { data, error } = await db.rpc("cancel_booking", { p_patient: patientId, p_number: number });
  failIfError(error, "cancel a booking");
  const row = (data as { result: CancelResult; cancelled_serial: number | null; doctor_name: string | null; visit_day: string | null }[])[0];
  const booking = row.cancelled_serial != null ? { serialNumber: row.cancelled_serial, doctorName: row.doctor_name!, day: row.visit_day! } : null;
  return { result: row.result, booking };
}

// Handles one incoming SMS: if it's a cancel text, cancels the booking and texts back what happened. Gives the
// serial that became free, or null when nothing was cancelled.
export async function onCancelText(message: IncomingSms): Promise<FreedSerial | null> {
  const asked = readNumberedText(message.message, "cancel");
  const sender = withoutTel(String(message.sourceAddress ?? ""));
  if (!asked || !sender) return null;
  if (!textsPerSender.tryUse(sender)) {
    note("Cancel text ignored: too many from one sender in an hour");
    return null;
  }
  const patientId = await senderOf(message);
  const number = asked === "unclear" ? null : asked.number;
  let outcome: { result: CancelResult; booking: { serialNumber: number; doctorName: string; day: string } | null };
  if (!patientId) outcome = { result: "none", booking: null };
  else if (asked === "unclear") outcome = { result: "which", booking: null };
  else outcome = await cancelBooking(patientId, number);
  const { result, booking } = outcome;
  note(`Cancel text: ${result}${booking ? ` (serial #${booking.serialNumber} on ${booking.day})` : ""}`);
  try {
    await sendSms(toSubscriberAddress(sender), cancelReplySms(result, booking, number));
  } catch (smsError) {
    note(`The reply to a cancel text failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
  }
  if (result !== "cancelled" || !patientId || !booking) return null;
  const { data, error } = await db
    .from("bookings")
    .select("doctor_id")
    .eq("patient_id", patientId)
    .eq("status", "cancelled")
    .eq("day", booking.day)
    .eq("serial_number", booking.serialNumber)
    .order("cancelled_at", { ascending: false })
    .limit(1);
  failIfError(error, "find the cancelled booking");
  return data?.[0] ? { doctorId: data[0].doctor_id as string, day: booking.day, serialNumber: booking.serialNumber } : null;
}

// Sends one number's how-to-cancel SMS again, for testing and filming: for its newest booking that can still
// be cancelled. Gives a short sentence saying what happened.
export async function cancelInfoNow(phone: string): Promise<string> {
  const { data, error } = await db
    .from("bookings")
    .select("day, serial_number, cancel_number, doctors (name, chamber_start), patients (subscriber_id)")
    .eq("phone", phone)
    .eq("status", "confirmed")
    .not("cancel_number", "is", null)
    .order("confirmed_at", { ascending: false })
    .limit(20);
  failIfError(error, "find booking to cancel");
  type Row = { day: string; serial_number: number; cancel_number: number; doctors: { name: string; chamber_start: number }; patients: { subscriber_id: string } };
  const booking = ((data ?? []) as unknown as Row[]).find((row) => canStillCancel(row.day, row.doctors.chamber_start));
  if (!booking) return "No upcoming Plus or member booking that can still be cancelled with this number.";
  await sendSms(booking.patients.subscriber_id, cancelInfoSms({ doctorName: booking.doctors.name, day: booking.day, cancelNumber: booking.cancel_number }));
  return `How-to-cancel SMS sent for serial #${booking.serial_number} with ${booking.doctors.name}, ${dayLabel(booking.day)} (number ${booking.cancel_number}).`;
}
