/*
  The exact words a patient sees right before paying, for each offer (two-offer booking, 9 Dec).
  The same texts are shown on screen AND sent to the server as `shownText` (the patient's agreement
  record), so they're built in one place and can never differ.
*/
import { words } from "@/data/words";
import type { Offer } from "@/lib/bookingApi";
import { formatDayMonth, formatExactFee, formatFee } from "@/lib/days";

// The texts of one "pay" screen: the sentences above the button, the button, its testing bracket, and the line under it
export type PayTexts = {
  lines: string[];
  button: string;
  buttonNote: string | null; // e.g. "(For testing: Applink charges ৳1.39 a day; Plus stops after 1 day)"
  atChamber: string; // e.g. "Pay ৳803 at the chamber"
};

// Today's real charge in brackets, while the server sends a testing charge (otherwise nothing)
export function testingNote(offer: Offer): string | null {
  const charge = offer.testingCharge;
  if (!charge) return null;
  const amount = formatExactFee(charge.amount);
  return charge.per === "day" ? words.booking.testingPerDay(amount, offer.days) : words.booking.testingPerBooking(amount);
}

// The Plus code screen: "Typing this code starts FastSerial Plus: ৳97.30 …", "Start Plus & book · ৳97.30"
export function plusCodeTexts(offer: Offer): PayTexts {
  return {
    lines: [words.booking.plusCodeSentence(formatExactFee(offer.exactPrice), formatFee(offer.priceBeforeTax))],
    button: words.booking.startPlus(formatExactFee(offer.exactPrice)),
    buttonNote: testingNote(offer),
    atChamber: words.booking.payAtChamber(formatFee(offer.payAtChamber)),
  };
}

// The member screen: "You have FastSerial Plus until 2 Jan", "This serial: ৳14 ahead, save ৳50 · …", "Book for ৳13.90"
export function memberTexts(offer: Offer, plusUntil: string): PayTexts {
  return {
    lines: [
      words.booking.memberUntil(formatDayMonth(plusUntil)),
      words.booking.memberThisSerial(formatFee(offer.shownPrice), formatFee(offer.discount)),
    ],
    button: words.booking.bookForMember(formatExactFee(offer.exactPrice)),
    buttonNote: testingNote(offer),
    atChamber: words.booking.payAtChamber(formatFee(offer.payAtChamber)),
  };
}

// The pre-book only pay screen: "৳13.90 from the Banglalink balance of 019•••••678", "Pay ৳13.90 & book"
export function prebookPayTexts(offer: Offer, maskedPhone: string): PayTexts {
  return {
    lines: [words.booking.prebookFrom(formatExactFee(offer.exactPrice), maskedPhone), words.booking.prebookNoSms],
    button: words.booking.payAndBook(formatExactFee(offer.exactPrice)),
    buttonNote: testingNote(offer),
    atChamber: words.booking.payAtChamber(formatFee(offer.payAtChamber)),
  };
}

// The payment code screen (only when the server asks for a code, e.g. the practice server): "Confirm payment"
export function paymentCodeTexts(offer: Offer): PayTexts {
  return { lines: [], button: words.booking.confirmPayment, buttonNote: null, atChamber: words.booking.payAtChamber(formatFee(offer.payAtChamber)) };
}

// Joins a screen's texts, one per line, into the agreement record sent to the server (at most 500 letters)
export function toShownText(texts: PayTexts): string {
  const button = texts.buttonNote ? `${texts.button} ${texts.buttonNote}` : texts.button;
  return [...texts.lines, button, texts.atChamber].join("\n").slice(0, 500);
}
