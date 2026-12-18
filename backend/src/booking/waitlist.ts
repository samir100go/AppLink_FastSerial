// Waitlist by SMS (the user's idea, 18 Dec): everyone with a booking is on it automatically. When a Plus or member
// booking is cancelled, the doctor's other Plus patients with a LATER serial are offered the free one, and the
// first to text "serial switch 1" (the number they also cancel with) gets it. Switching is free.
//   - Same day: every patient with a later serial. Later days: only if the cancelled day was full, because
//     otherwise they could have booked that day anyway.
//   - The serial they leave becomes free for the next person who books; it isn't offered around again.
//   - Someone booking on the website at that moment can also take the free serial: first come, first served.
// Called by the incoming-SMS receiver (applink/callbacks.ts).
import { sendSms, toSubscriberAddress, withoutTel } from "../applink/client.js";
import type { IncomingSms } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { canStillCancel, readNumberedText, senderOf, type FreedSerial } from "./cancel.js";
import { holdSpot } from "./charge.js";
import { note } from "./http.js";
import { RateLimit } from "./limits.js";
import { activeMembership } from "./memberships.js";
import { bookingAmounts } from "./offerSettings.js";
import { dayLabel, earlierSerialSms, switchReplySms, type SwitchDetails, type SwitchResult } from "./smsTexts.js";

// At most 10 switch texts per sender an hour get an answer (each answer is an SMS from us).
const textsPerSender = new RateLimit(10, 60);

type Waiting = { id: string; patient_id: string; day: string; serial_number: number; cancel_number: number; patients: { subscriber_id: string } };
type DoctorHours = { name: string; chamber_start: number; chamber_end: number; daily_limit: number };

// Whether a day was full just before one serial became free: exactly one is left now.
async function wasFull(doctorId: string, day: string): Promise<boolean> {
  const { data, error } = await db.from("serials_left_by_day").select("serials_left").eq("doctor_id", doctorId).eq("day", day).maybeSingle();
  failIfError(error, "check if the day was full");
  return data?.serials_left === 1;
}

// Saves the offer on one booking and texts its patient.
async function offerTo(booking: Waiting, freed: FreedSerial, doctor: DoctorHours): Promise<void> {
  const { error } = await db
    .from("bookings")
    .update({ switch_day: freed.day, switch_serial: freed.serialNumber, switch_offered_at: new Date().toISOString() })
    .eq("id", booking.id)
    .eq("status", "confirmed");
  failIfError(error, "save an offer");
  await sendSms(
    booking.patients.subscriber_id,
    earlierSerialSms({
      serialNumber: freed.serialNumber,
      day: freed.day,
      doctorName: doctor.name,
      chamberStart: doctor.chamber_start,
      chamberEnd: doctor.chamber_end,
      dailyLimit: doctor.daily_limit,
      switchNumber: booking.cancel_number,
    }),
  );
}

// Offers a serial that just became free to everyone waiting (see the rules at the top), one SMS per patient.
// Only patients whose Plus is on; activeMembership also keeps the practice server away from real bookings.
// Gives how many were offered it.
export async function offerEarlierSerial(freed: FreedSerial): Promise<number> {
  const { data: doctor, error: doctorError } = await db
    .from("doctors")
    .select("name, chamber_start, chamber_end, daily_limit")
    .eq("id", freed.doctorId)
    .single();
  failIfError(doctorError, "find doctor for the waitlist");
  const { data, error } = await db
    .from("bookings")
    .select("id, patient_id, day, serial_number, cancel_number, patients (subscriber_id)")
    .eq("doctor_id", freed.doctorId)
    .eq("status", "confirmed")
    .not("cancel_number", "is", null)
    .gte("day", freed.day)
    .order("day")
    .order("serial_number");
  failIfError(error, "find who is waiting");
  const full = await wasFull(freed.doctorId, freed.day);
  const waiting = ((data ?? []) as unknown as Waiting[]).filter((b) => (b.day === freed.day ? b.serial_number > freed.serialNumber : full));

  const asked = new Set<string>();
  for (const booking of waiting) {
    if (asked.has(booking.patient_id) || !(await activeMembership(booking.patient_id))) continue;
    asked.add(booking.patient_id);
    try {
      await offerTo(booking, freed, doctor as DoctorHours);
    } catch (smsError) {
      note(`Waitlist SMS failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
    }
  }
  if (asked.size) note(`Waitlist: serial #${freed.serialNumber} on ${freed.day} offered to ${asked.size} patient(s)`);
  return asked.size;
}

// Handles one incoming SMS: if it's a switch text, moves the booking to the offered serial (the database checks
// everything in one go, see switch_booking) and texts back what happened.
export async function onSwitchText(message: IncomingSms): Promise<void> {
  const asked = readNumberedText(message.message, "switch");
  const sender = withoutTel(String(message.sourceAddress ?? ""));
  if (!asked || !sender) return;
  if (!textsPerSender.tryUse(sender)) {
    note("Switch text ignored: too many from one sender in an hour");
    return;
  }
  const patientId = await senderOf(message);
  const number = asked === "unclear" ? null : asked.number;
  let result: SwitchResult = patientId ? "which" : "no_offer";
  let details: SwitchDetails | null = null;
  if (patientId && asked !== "unclear") {
    const { data, error } = await db.rpc("switch_booking", { p_patient: patientId, p_number: number });
    failIfError(error, "switch a booking");
    const row = (data as {
      result: SwitchResult; new_serial: number | null; new_day: string | null; kept_serial: number | null; kept_day: string | null;
      doc_name: string | null; opens_hour: number | null; closes_hour: number | null; doc_limit: number | null;
    }[])[0];
    result = row.result;
    if (row.new_serial != null && row.doc_name != null) {
      details = {
        newSerial: row.new_serial, newDay: row.new_day!, keptSerial: row.kept_serial!, keptDay: row.kept_day!, doctorName: row.doc_name,
        chamberStart: row.opens_hour!, chamberEnd: row.closes_hour!, dailyLimit: row.doc_limit!,
      };
    }
  }
  note(`Switch text: ${result}${details ? ` (#${details.keptSerial} on ${details.keptDay} → #${details.newSerial} on ${details.newDay})` : ""}`);
  try {
    await sendSms(toSubscriberAddress(sender), switchReplySms(result, details, number));
  } catch (smsError) {
    note(`The reply to a switch text failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
  }
}

// The doctor used for a free test booking (waitlistNow).
const TEST_DOCTOR = "nusrat-jahan";

// Makes a free booking for a test: no payment and no booking SMS, but otherwise like a member booking. On the
// test doctor's next day that is open, not full, and whose chamber hasn't opened yet.
async function makeTestBooking(patientId: string, phone: string): Promise<void> {
  const { data: doctor, error } = await db.from("doctors").select("fee, chamber_start").eq("id", TEST_DOCTOR).single();
  failIfError(error, "find test doctor");
  const { data: days, error: dayError } = await db
    .from("serials_left_by_day")
    .select("day")
    .eq("doctor_id", TEST_DOCTOR)
    .gt("serials_left", 0)
    .order("day");
  failIfError(dayError, "find a day for a test booking");
  const day = (days ?? []).map((row) => row.day as string).find((d) => canStillCancel(d, doctor!.chamber_start as number));
  if (!day) throw new Error("No free day for a test booking.");
  const amounts = bookingAmounts(Number(doctor!.fee), "member");
  const { paymentId } = await holdSpot({ patientId, phone, doctorId: TEST_DOCTOR, date: day, offer: "member", amount: 0, ...amounts, consentText: null });
  const { error: confirmError } = await db.rpc("confirm_booking", { p_payment_id: paymentId, p_paid: 0 });
  failIfError(confirmError, "confirm a test booking");
}

// Tests the waitlist with one phone: pretends that a random earlier serial on the day of this number's newest
// upcoming booking was cancelled, and offers it to this number only (nobody else is texted). Without an upcoming
// booking it makes a free test booking first. Gives sentences saying what happened.
export async function waitlistNow(phone: string): Promise<string> {
  const { data: patients, error: patientError } = await db.from("patients").select("id").eq("phone", phone);
  failIfError(patientError, "find patient for a waitlist test");
  const patientId = patients?.[0]?.id as string | undefined;
  if (!patientId) return "This number hasn't booked with FastSerial yet.";
  if (!(await activeMembership(patientId))) return "This number's FastSerial Plus isn't on, so Applink can't text it.";

  type Upcoming = Waiting & { doctor_id: string; doctors: DoctorHours };
  // Finds this patient's newest booking whose chamber hasn't opened yet.
  const findUpcoming = async (): Promise<Upcoming | undefined> => {
    const { data, error } = await db
      .from("bookings")
      .select("id, patient_id, doctor_id, day, serial_number, cancel_number, patients (subscriber_id), doctors (name, chamber_start, chamber_end, daily_limit)")
      .eq("patient_id", patientId)
      .eq("status", "confirmed")
      .not("cancel_number", "is", null)
      .order("confirmed_at", { ascending: false });
    failIfError(error, "find upcoming booking");
    return ((data ?? []) as unknown as Upcoming[]).find((b) => canStillCancel(b.day, b.doctors.chamber_start));
  };
  let booking = await findUpcoming();
  const made = !booking;
  if (!booking) {
    await makeTestBooking(patientId, phone);
    booking = await findUpcoming();
  }
  if (!booking) return "Couldn't make a test booking. Please tell Claude.";

  const { data: others, error } = await db
    .from("bookings")
    .select("serial_number")
    .eq("doctor_id", booking.doctor_id)
    .eq("day", booking.day)
    .eq("status", "confirmed");
  failIfError(error, "find serials in use");
  const inUse = new Set((others ?? []).map((row) => row.serial_number as number));
  const earlier = Array.from({ length: booking.serial_number - 1 }, (_, i) => i + 1).filter((serial) => !inUse.has(serial));
  if (!earlier.length) return `Serial #${booking.serial_number} with ${booking.doctors.name} is already the earliest one possible. Cancel it by SMS and run this again.`;
  const serialNumber = earlier[Math.floor(Math.random() * earlier.length)];
  await offerTo(booking, { doctorId: booking.doctor_id, day: booking.day, serialNumber }, booking.doctors);
  note(`Waitlist test: serial #${serialNumber} on ${booking.day} offered to one number`);
  return (
    `${made ? "You had no upcoming booking, so a free test booking was made. " : ""}Your serial: #${booking.serial_number} with ${booking.doctors.name}, ${dayLabel(booking.day)}.\n` +
    `Pretended that serial #${serialNumber} was cancelled, and sent you the waitlist SMS.\n` +
    `To switch, text: serial switch ${booking.cancel_number}\nTo cancel afterwards, text: serial cancel ${booking.cancel_number}`
  );
}
