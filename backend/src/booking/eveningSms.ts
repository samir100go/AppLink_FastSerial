// Shared by the two SMS that go out by themselves in the evening: the reminder the day before a visit
// (reminders.ts, 6 PM) and the question for a review after it (reviews.ts, 10 PM).
// Both follow the same rule so nobody gets one twice: a booking is marked BEFORE its SMS is sent.
import { ApplinkError, sendSms } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { note } from "./http.js";
import { activeMembership } from "./memberships.js";

// Tries per booking when Applink refuses the SMS (a refused SMS was surely not sent).
const MAX_TRIES = 3;
// Bangladesh is 6 hours ahead of UTC all year.
const BANGLADESH_MS = 6 * 60 * 60_000;

// Refused tries per booking and kind of SMS, in memory.
const tries = new Map<string, number>();

// The booking column that remembers when each kind of SMS was sent.
export type SentColumn = "reminder_sent_at" | "review_asked_at";
export type SmsBooking = { id: string; patient_id: string; day: string; serial_number: number; patients: { subscriber_id: string } };

// The date and hour in Bangladesh, tomorrow's date, and a way to get the moment of an hour there today.
export function bangladeshNow(now: Date): { today: string; tomorrow: string; hour: number; todayAt: (hour: number) => string } {
  const local = new Date(now.getTime() + BANGLADESH_MS);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return {
    today: new Date(midnight).toISOString().slice(0, 10),
    tomorrow: new Date(midnight + 24 * 60 * 60_000).toISOString().slice(0, 10),
    hour: local.getUTCHours(),
    todayAt: (hour) => new Date(midnight + hour * 60 * 60_000 - BANGLADESH_MS).toISOString(),
  };
}

// Sets or clears a booking's "sent" mark. Setting it only works if it was empty, and says whether it did.
async function markSent(bookingId: string, column: SentColumn, sent: boolean): Promise<boolean> {
  const change = db.from("bookings").update({ [column]: sent ? new Date().toISOString() : null }).eq("id", bookingId);
  const { data, error } = await (sent ? change.is(column, null) : change).select("id");
  failIfError(error, `mark ${column}`);
  return (data ?? []).length > 0;
}

// Sends each booking its SMS (one or more parts, in order), once. Only patients whose Plus is on are texted;
// activeMembership also keeps the practice server away from real bookings (both share one database).
// Refused by Applink → tried again, up to 3 times; no answer → left alone, it may have arrived.
export async function sendOnce<B extends SmsBooking>(bookings: B[], column: SentColumn, what: string, texts: (booking: B) => string[]): Promise<number> {
  let sent = 0;
  for (const booking of bookings) {
    const key = `${column}|${booking.id}`;
    if ((tries.get(key) ?? 0) >= MAX_TRIES) continue;
    if (!(await activeMembership(booking.patient_id))) continue;
    if (!(await markSent(booking.id, column, true))) continue;
    let partsSent = 0;
    try {
      for (const text of texts(booking)) {
        await sendSms(booking.patients.subscriber_id, text);
        partsSent += 1;
      }
      sent += 1;
      note(`${what} sent for serial #${booking.serial_number} on ${booking.day}`);
    } catch (smsError) {
      if (smsError instanceof ApplinkError && partsSent === 0) {
        tries.set(key, (tries.get(key) ?? 0) + 1);
        await markSent(booking.id, column, false);
      }
      note(`${what} for serial #${booking.serial_number} failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
    }
  }
  return sent;
}
