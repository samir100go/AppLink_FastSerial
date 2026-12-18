// Reminder SMS the evening before a visit (the user's choices, 18 Dec): at 6 PM Bangladesh time, every Plus or
// member booking for tomorrow gets one SMS from 21213 with an estimated time for its serial number.
//   - Pre-book only gets none (the patient isn't subscribed, so Applink can't text them).
//   - Someone who books after 6 PM for tomorrow gets none: their confirmation SMS has only just arrived.
//   - Nobody gets it twice (eveningSms.ts). For filming, remindNow.ts sends one straight away.
import { sendSms } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { bangladeshNow, sendOnce, type SmsBooking } from "./eveningSms.js";
import { activeMembership } from "./memberships.js";
import { dayLabel, reminderSms } from "./smsTexts.js";

// Reminders go out from 6 PM. If the server was down then, it catches up until 9 PM, never later at night.
const REMIND_FROM_HOUR = 18;
const REMIND_UNTIL_HOUR = 21;

type ReminderBooking = SmsBooking & {
  pay_at_chamber: number | string | null;
  doctors: { name: string; chamber_start: number; chamber_end: number; daily_limit: number };
};
const REMINDER_FIELDS =
  "id, patient_id, day, serial_number, pay_at_chamber, doctors (name, chamber_start, chamber_end, daily_limit), patients (subscriber_id)";

// Writes one booking's reminder.
function reminderFor(booking: ReminderBooking): string {
  return reminderSms({
    day: booking.day,
    serialNumber: booking.serial_number,
    doctorName: booking.doctors.name,
    chamberStart: booking.doctors.chamber_start,
    chamberEnd: booking.doctors.chamber_end,
    dailyLimit: booking.doctors.daily_limit,
    payAtChamber: booking.pay_at_chamber == null ? null : Number(booking.pay_at_chamber),
  });
}

// One look: between 6 and 9 PM, sends the reminders for tomorrow that haven't gone out yet. Gives how many.
export async function sendDueReminders(now = new Date()): Promise<number> {
  const { tomorrow, hour, todayAt } = bangladeshNow(now);
  if (hour < REMIND_FROM_HOUR || hour >= REMIND_UNTIL_HOUR) return 0;
  const { data, error } = await db
    .from("bookings")
    .select(REMINDER_FIELDS)
    .eq("day", tomorrow)
    .eq("status", "confirmed")
    .in("offer", ["plus", "member"])
    .is("reminder_sent_at", null)
    .lt("confirmed_at", todayAt(REMIND_FROM_HOUR))
    .order("serial_number");
  failIfError(error, "find reminders to send");
  return sendOnce((data ?? []) as unknown as ReminderBooking[], "reminder_sent_at", "Reminder SMS", (booking) => [reminderFor(booking)]);
}

// Sends one number's reminder right now, for filming: its newest confirmed Plus or member booking for
// tomorrow, even if it already got one. Gives a short sentence saying what happened.
export async function remindNow(phone: string, now = new Date()): Promise<string> {
  const { tomorrow } = bangladeshNow(now);
  const { data, error } = await db
    .from("bookings")
    .select(REMINDER_FIELDS)
    .eq("phone", phone)
    .eq("day", tomorrow)
    .eq("status", "confirmed")
    .in("offer", ["plus", "member"])
    .order("confirmed_at", { ascending: false })
    .limit(1);
  failIfError(error, "find booking to remind");
  const booking = (data?.[0] as unknown as ReminderBooking | undefined) ?? null;
  if (!booking) return `No confirmed Plus or member booking for tomorrow (${dayLabel(tomorrow)}) with this number.`;
  if (!(await activeMembership(booking.patient_id))) return "This number's FastSerial Plus isn't on, so Applink can't text it.";
  await sendSms(booking.patients.subscriber_id, reminderFor(booking));
  const { error: markError } = await db.from("bookings").update({ reminder_sent_at: new Date().toISOString() }).eq("id", booking.id);
  failIfError(markError, "mark reminder");
  return `Reminder sent for serial #${booking.serial_number} with ${booking.doctors.name}.`;
}
