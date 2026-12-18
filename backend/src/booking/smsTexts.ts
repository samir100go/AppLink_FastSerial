// Every SMS FastSerial sends, word for word, in one place (change the wording here).
// Rules: plain letters only ("Tk" and "-", never "৳" or "–", which would split the SMS into 70-character
// pieces), at most 160 characters so it stays one SMS, and "- FastSerial" at the end (the user's choice, 18 Dec;
// the thank-you for a review ends with the name anyway).

// How a patient cancels, e.g. "serial<space>cancel<space>1" (the user's wording, 18 Dec). It has to start with
// "serial": many apps share 21213, and Applink uses that first word to know the text is for us.
const CANCEL_COMMAND = "serial<space>cancel<space>";
// How a patient takes an earlier serial from the waitlist.
const SWITCH_COMMAND = "serial<space>switch<space>";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Turns "2026-11-28" into "Sat 28 Nov".
export function dayLabel(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

// Turns a 24-hour clock hour into "5 PM" style text.
function hourLabel(hour: number): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${hour < 12 || hour === 24 ? "AM" : "PM"}`;
}

// Turns chamber hours into "5-9 PM", or "10 AM-1 PM" when they cross noon. Uses a plain "-",
// because "–" would switch the SMS to the 70-characters-per-piece kind.
function hoursLabel(start: number, end: number): string {
  if (start < 12 === end < 12) return `${start % 12 === 0 ? 12 : start % 12}-${hourLabel(end)}`;
  return `${hourLabel(start)}-${hourLabel(end)}`;
}

// Turns a Taka amount into "Tk 998" or "Tk 1,000" ("Tk", not "৳", for the same SMS reason).
export function taka(amount: number): string {
  return `Tk ${Math.round(amount).toLocaleString("en-US")}`;
}

// Writes the confirmation SMS, e.g. for Plus or a member booking: "Serial #16 with Dr. Nusrat Jahan, Sat 28 Nov,
// 5-9 PM, House 42, Road 11, Banani, Dhaka 1213. Pay the remaining Tk 1,303 at the chamber. - FastSerial"
// (signed at the end like the reminder SMS, the user's choice, 18 Dec).
// For the old ৳2 booking (no payAtChamber saved) it adds "Paid Tk 2." and the ৳2 counts towards the fee
// (the user's decision, 27 Nov).
export function confirmationSms(input: {
  serialNumber: number;
  doctorName: string;
  day: string;
  chamberStart: number;
  chamberEnd: number;
  address: string;
  fee: number;
  paid: number;
  payAtChamber?: number | null;
}): string {
  const rest = input.payAtChamber ?? input.fee - input.paid;
  const payAtChamber = rest > 0 ? `Pay the remaining ${taka(rest)} at the chamber.` : "Nothing more to pay at the chamber.";
  const paid = input.payAtChamber == null ? ` Paid ${taka(input.paid)}.` : "";
  return (
    `Serial #${input.serialNumber} with ${input.doctorName}, ${dayLabel(input.day)}, ` +
    `${hoursLabel(input.chamberStart, input.chamberEnd)}, ${input.address}.${paid} ${payAtChamber} - FastSerial`
  );
}

// Estimates when a serial number's turn comes, e.g. "8:25 PM": the chamber hours shared equally between the
// doctor's daily patients, rounded to 5 minutes. Only a guess, so the SMS says "around".
export function estimatedTime(serialNumber: number, chamberStart: number, chamberEnd: number, dailyLimit: number): string {
  const minutesEach = ((chamberEnd - chamberStart) * 60) / dailyLimit;
  const place = Math.min(Math.max(serialNumber, 1), dailyLimit) - 1; // never before opening or after the last turn
  const minutes = chamberStart * 60 + Math.round((place * minutesEach) / 5) * 5;
  const hour = Math.floor(minutes / 60);
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${String(minutes % 60).padStart(2, "0")} ${hour % 24 < 12 ? "AM" : "PM"}`;
}

// Writes the reminder SMS (the user's wording, 18 Dec). Plain letters and at most 160 of them, so it stays
// one SMS ("min", not "minutes": the longest doctor name went over): "Tomorrow (Sat 19 Dec) around 8:25 PM you
// have serial #18 with Dr. Nusrat Jahan. Please arrive 30 min early. Pay Tk 936 at the chamber. - FastSerial"
export function reminderSms(input: {
  day: string;
  serialNumber: number;
  doctorName: string;
  chamberStart: number;
  chamberEnd: number;
  dailyLimit: number;
  payAtChamber: number | null;
}): string {
  const time = estimatedTime(input.serialNumber, input.chamberStart, input.chamberEnd, input.dailyLimit);
  const pay = input.payAtChamber && input.payAtChamber > 0 ? ` Pay ${taka(input.payAtChamber)} at the chamber.` : "";
  return (
    `Tomorrow (${dayLabel(input.day)}) around ${time} you have serial #${input.serialNumber} with ${input.doctorName}. ` +
    `Please arrive 30 min early.${pay} - FastSerial`
  );
}

// The second SMS after a Plus or member booking: how to cancel it, e.g. "To cancel your appointment with
// Dr. Nusrat Jahan (Sat 19 Dec), text serial<space>cancel<space>1 to 21213. - FastSerial".
export function cancelInfoSms(input: { doctorName: string; day: string; cancelNumber: number }): string {
  return `To cancel your appointment with ${input.doctorName} (${dayLabel(input.day)}), text ${CANCEL_COMMAND}${input.cancelNumber} to 21213. - FastSerial`;
}

export type CancelResult = "cancelled" | "already" | "too_late" | "not_found" | "none" | "which";

// The reply to a cancel text, for each way it can end (see cancel_booking in the database).
export function cancelReplySms(result: CancelResult, booking: { serialNumber: number; doctorName: string; day: string } | null, typedNumber: number | null): string {
  const which = booking ? `serial #${booking.serialNumber} with ${booking.doctorName} on ${dayLabel(booking.day)}` : "";
  switch (result) {
    case "cancelled":
      return `Your ${which} is cancelled. - FastSerial`;
    case "already":
      return `Your ${which} was already cancelled. - FastSerial`;
    case "too_late":
      return `Your ${which} can't be cancelled any more, because the chamber has opened. - FastSerial`;
    case "not_found":
      return `We couldn't find a booking to cancel with number ${typedNumber}. Please check the number in your SMS and try again. - FastSerial`;
    case "none":
      return "You have no upcoming booking to cancel. - FastSerial";
    case "which":
      return `Which booking? Please text ${CANCEL_COMMAND} and the number from your SMS to 21213. - FastSerial`;
  }
}

// The two SMS after a visit that ask for a review (the user's wording, 18 Dec): how to send it, then an example.
export function reviewAskSms(doctorName: string): string[] {
  return [
    `How was your visit to ${doctorName}? Text serial<space>your name<space>your rating<space>your review to 21213. - FastSerial`,
    "Example: serial Abdur Rahim 5 Very kind doctor. 5 is best, 1 is worst. To hide your name, write hide instead: serial hide 5 Very kind doctor. - FastSerial",
  ];
}

// The reply when a review is on the website (the user's wording, 18 Dec).
export const REVIEW_ACCEPTED_SMS = "Your review is accepted! Thank you for using FastSerial.";

// The waitlist SMS when an earlier serial becomes free (the user's idea, 18 Dec), e.g. "Earlier serial open: #8
// (around 6:25 PM) with Dr. Nusrat Jahan, Sat 19 Dec. To switch, text serial<space>switch<space>1 to 21213. - FastSerial".
export function earlierSerialSms(input: {
  serialNumber: number; day: string; doctorName: string; chamberStart: number; chamberEnd: number; dailyLimit: number; switchNumber: number;
}): string {
  const time = estimatedTime(input.serialNumber, input.chamberStart, input.chamberEnd, input.dailyLimit);
  return (
    `Earlier serial open: #${input.serialNumber} (around ${time}) with ${input.doctorName}, ${dayLabel(input.day)}. ` +
    `To switch, text ${SWITCH_COMMAND}${input.switchNumber} to 21213. - FastSerial`
  );
}

export type SwitchResult = "switched" | "taken" | "too_late" | "no_offer" | "not_found" | "which";
export type SwitchDetails = {
  newSerial: number; newDay: string; keptSerial: number; keptDay: string; doctorName: string; chamberStart: number; chamberEnd: number; dailyLimit: number;
};

// The reply to a switch text, for each way it can end (see switch_booking in the database).
export function switchReplySms(result: SwitchResult, d: SwitchDetails | null, typedNumber: number | null): string {
  if (d && result === "switched") {
    const time = estimatedTime(d.newSerial, d.chamberStart, d.chamberEnd, d.dailyLimit);
    return `Done! Your serial with ${d.doctorName} on ${dayLabel(d.newDay)} is now #${d.newSerial}, around ${time}. - FastSerial`;
  }
  if (d && result === "taken") return `Sorry, serial #${d.newSerial} with ${d.doctorName} is already taken. You keep serial #${d.keptSerial} on ${dayLabel(d.keptDay)}. - FastSerial`;
  if (d && result === "too_late") return `Sorry, it's too late to switch: the chamber has opened. You keep serial #${d.keptSerial} on ${dayLabel(d.keptDay)}. - FastSerial`;
  if (result === "which") return `Which booking? Please text ${SWITCH_COMMAND} and the number from your SMS to 21213. - FastSerial`;
  if (result === "not_found") return `We couldn't find a booking to switch with number ${typedNumber}. Please check the number in your SMS and try again. - FastSerial`;
  return "There is no earlier serial to switch to right now. Your booking stays the same. - FastSerial";
}
