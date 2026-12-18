// Reviews by SMS (the user's design, 18 Dec). At 10 PM on the day of the visit we ask every Plus or member
// patient; they text "serial Rahim 5 Very kind doctor" to 21213, and the review is on the doctor's page within
// about a minute.
//   - The rating number is the divider: before it is the name (at most 4 words), after it the review.
//     "hide", no name, or too many words → the name is hidden ("FastSerial patient").
//   - Only someone we asked can review, once per visit; it's for the last visit we asked about.
//   - A text we can't read is only noted in the log, with no reply (the user decides about that later).
import { sendSms, toSubscriberAddress, withoutTel } from "../applink/client.js";
import type { IncomingSms } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { readNumberedText, senderOf } from "./cancel.js";
import { bangladeshNow, sendOnce, type SmsBooking } from "./eveningSms.js";
import { note } from "./http.js";
import { activeMembership } from "./memberships.js";
import { dayLabel, REVIEW_ACCEPTED_SMS, reviewAskSms } from "./smsTexts.js";

// We ask from 10 PM (every chamber is closed by then) until midnight, if the server was down at 10.
const ASK_FROM_HOUR = 22;
// The name shown when the patient hides theirs.
const HIDDEN_NAME = "FastSerial patient";
const MAX_NAME_WORDS = 4;
const MAX_NAME_LETTERS = 40;
const MAX_REVIEW_LETTERS = 500;
// Words people may copy from the instructions instead of a name: the name is hidden then.
const NOT_A_NAME = /^(hide|show|name|your name|rating|your rating|review|your review)$/i;

type AskBooking = SmsBooking & { doctors: { name: string; chamber_end: number } };
const ASK_FIELDS = "id, patient_id, day, serial_number, doctors (name, chamber_end), patients (subscriber_id)";

// Turns the words before the rating into the name to show: letters only, at most 40; "rahim" → "Rahim".
function nameToShow(words: string[]): string {
  const name = words.join(" ").replace(/^[\s.,:;-]+|[\s,:;-]+$/g, "");
  if (!name || words.length > MAX_NAME_WORDS || name.length > MAX_NAME_LETTERS) return HIDDEN_NAME;
  if (NOT_A_NAME.test(name) || !/^[\p{L}\p{M} .'-]+$/u.test(name)) return HIDDEN_NAME;
  return name === name.toLowerCase() ? name.replace(/(^|[ -])(\p{L})/gu, (_all, before: string, letter: string) => before + letter.toUpperCase()) : name;
}

// Reads a review text, or gives null when it isn't one we can publish: the first number from 1 to 5 standing
// alone ("5", "5/5", "5,", "৫") is the rating. With more than 4 words before it, it only counts with "star(s)"
// after it, "/5", or at the very end ("... very happy 5 stars"), so "waited for 3 hours" isn't 3 stars; then the
// whole sentence is the review. Phone numbers in the review are hidden, because it's published right away.
export function readReviewText(message: unknown): { author: string; stars: number; text: string } | null {
  if (typeof message !== "string" || readNumberedText(message, "cancel") || readNumberedText(message, "switch")) return null;
  const tidy = message.replace(/<\s*space\s*>/gi, " ").replace(/\s+/g, " ").trim();
  const said = /^serial (.+)$/i.exec(tidy)?.[1];
  if (!said) return null;
  const words = said.split(" ");
  const isStars = (word: string | undefined) => /^stars?[.,!:;]*$/i.test(word ?? "");
  for (const [place, word] of words.entries()) {
    const rating = /^([1-5১-৫])(\/[5৫])?[.,!:;-]*$/.exec(word);
    if (!rating) continue;
    const sentence = place > MAX_NAME_WORDS;
    if (sentence && !rating[2] && !isStars(words[place + 1]) && place !== words.length - 1) continue;
    const after = words.slice(isStars(words[place + 1]) ? place + 2 : place + 1);
    const text = (sentence ? said : after.join(" "))
      .replace(/(\+?৮?৮?[0-9০-৯][0-9০-৯ -]{8,}[0-9০-৯])/g, "[number hidden]")
      .replace(/^[\s.,:;-]+/, "")
      .slice(0, MAX_REVIEW_LETTERS)
      .trim();
    if (!/\p{L}/u.test(text)) return null; // a rating without any words isn't a review
    const digit = rating[1];
    const stars = digit >= "০" ? digit.charCodeAt(0) - 0x09e6 : Number(digit);
    return { author: sentence ? HIDDEN_NAME : nameToShow(words.slice(0, place)), stars, text };
  }
  return null;
}

// Handles one incoming SMS: if it's a review from a patient we asked, publishes it and says thank you.
export async function onReviewText(message: IncomingSms): Promise<void> {
  const review = readReviewText(message.message);
  const sender = withoutTel(String(message.sourceAddress ?? ""));
  if (!review || !sender) return;
  const patientId = await senderOf(message);
  if (!patientId) return;
  const { data, error } = await db.rpc("add_sms_review", {
    p_patient: patientId,
    p_author: review.author,
    p_stars: review.stars,
    p_text: review.text,
  });
  failIfError(error, "save a review");
  const row = (data as { outcome: string; new_review: string | null; reviewed_doctor: string | null }[])[0];
  if (row.outcome !== "saved") {
    note("Review text from someone with no visit to review: not published");
    return;
  }
  note(`Review published: ${review.stars} star(s) for ${row.reviewed_doctor} (${row.new_review})`);
  try {
    await sendSms(toSubscriberAddress(sender), REVIEW_ACCEPTED_SMS);
  } catch (smsError) {
    note(`The thank-you for a review failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
  }
}

// One look: from 10 PM, asks for a review for today's visits that haven't been asked about yet (only once the
// chamber has closed). Gives how many patients were asked.
export async function askForReviews(now = new Date()): Promise<number> {
  const { today, hour } = bangladeshNow(now);
  if (hour < ASK_FROM_HOUR) return 0;
  const { data, error } = await db
    .from("bookings")
    .select(ASK_FIELDS)
    .eq("day", today)
    .eq("status", "confirmed")
    .in("offer", ["plus", "member"])
    .is("review_asked_at", null)
    .order("serial_number");
  failIfError(error, "find visits to ask about");
  const closed = ((data ?? []) as unknown as AskBooking[]).filter((booking) => booking.doctors.chamber_end <= hour);
  return sendOnce(closed, "review_asked_at", "Review question", (booking) => reviewAskSms(booking.doctors.name));
}

// Asks one number for a review right now, for testing and filming: for its newest confirmed booking that came
// with SMS, whatever the day (old ৳2 practice bookings too). Running it again allows one more review, for a
// second take. Gives a short sentence saying what happened.
export async function askForReviewNow(phone: string): Promise<string> {
  const { data: patients, error: patientError } = await db.from("patients").select("id").eq("phone", phone);
  failIfError(patientError, "find patient to ask");
  const patientId = patients?.[0]?.id as string | undefined;
  if (!patientId) return "This number hasn't booked with FastSerial yet.";
  const { data, error } = await db
    .from("bookings")
    .select(ASK_FIELDS)
    .eq("patient_id", patientId)
    .eq("status", "confirmed")
    .in("offer", ["plus", "member", "basic"])
    .order("confirmed_at", { ascending: false })
    .limit(1);
  failIfError(error, "find visit to ask about");
  const booking = (data?.[0] as unknown as AskBooking | undefined) ?? null;
  if (!booking) return "No confirmed booking to review with this number.";
  if (!(await activeMembership(patientId))) return "This number's FastSerial Plus isn't on, so Applink can't text it.";
  for (const text of reviewAskSms(booking.doctors.name)) await sendSms(booking.patients.subscriber_id, text);
  const { error: markError } = await db
    .from("bookings")
    .update({ review_asked_at: new Date().toISOString(), reviewed_at: null, review_id: null })
    .eq("id", booking.id);
  failIfError(markError, "mark review question");
  return `Review question sent for ${booking.doctors.name} (visit on ${dayLabel(booking.day)}).`;
}
