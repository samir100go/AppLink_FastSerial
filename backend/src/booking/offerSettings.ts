// The two ways to pre-book, and a Plus member's extra bookings: every price and rule in one place
// (the user's decisions, 30 Nov – 8 Dec). The screens never work out an amount themselves.
//   plus    = FastSerial Plus: an Applink subscription (৳70 + tax = ৳97.30), save ৳100, SMS features
//   prebook = pre-book only: one Applink payment (৳10 + tax = ৳13.90), save ৳50, no SMS, no sign-in
//   member  = a Plus member's next serials: one payment each (৳13.90), save ৳50, with SMS
// While PRICING=testing (the default), Applink really charges less (৳1/day subscription, ৳2 per payment);
// the screens show that in brackets, and the planned whole-Taka amounts still come off at the chamber.
import { config } from "../config.js";

export type OfferId = "plus" | "prebook" | "member";

// The launch prices (Taka). shownPrice is the whole Taka on the cards and the amount that comes off at the
// chamber; exactPrice is the exact charge on the last button (price + about 39% mobile tax).
const PRICES: Record<OfferId, { priceBeforeTax: number; shownPrice: number; exactPrice: number; discount: number }> = {
  plus: { priceBeforeTax: 70, shownPrice: 97, exactPrice: 97.3, discount: 100 },
  prebook: { priceBeforeTax: 10, shownPrice: 14, exactPrice: 13.9, discount: 50 },
  member: { priceBeforeTax: 10, shownPrice: 14, exactPrice: 13.9, discount: 50 },
};

// What Applink really charges today, with tax (testing only): the subscription per day, a payment per booking.
const TESTING_CHARGES: Record<OfferId, { amount: number; per: "day" | "booking" }> = {
  plus: { amount: 1.39, per: "day" },
  prebook: { amount: 2.78, per: "booking" },
  member: { amount: 2.78, per: "booking" },
};

// The longest "shownText" we keep: the exact sentence on screen before paying.
const MAX_SHOWN_TEXT = 500;

// What we ask Applink to charge for a pre-book only or member booking, in Taka before tax:
// ৳2 while testing (the lowest amount Applink allows), ৳10 at launch.
export function chargeAmount(): number {
  return config.pricing === "launch" ? 10 : 2;
}

// How many days FastSerial Plus lasts before FastSerial stops it: 1 while testing (Applink charges the
// subscription daily), 30 at launch.
export function plusDays(): number {
  return config.pricing === "launch" ? 30 : 1;
}

// What the patient still pays at the chamber: the doctor's fee minus the whole Taka paid ahead and the
// discount (e.g. ৳1,500 − ৳97 − ৳100 = ৳1,303), never below 0.
export function payAtChamber(fee: number, offer: OfferId): number {
  const { shownPrice, discount } = PRICES[offer];
  return Math.max(0, fee - shownPrice - discount);
}

// The amounts saved with a booking: paid ahead (whole Taka), discount, and what's left at the chamber.
export function bookingAmounts(fee: number, offer: OfferId): { paidAhead: number; discount: number; payAtChamber: number } {
  return { paidAhead: PRICES[offer].shownPrice, discount: PRICES[offer].discount, payAtChamber: payAtChamber(fee, offer) };
}

// One offer, exactly as GET /offers sends it to the screens.
export function describeOffer(offer: OfferId, fee: number) {
  return {
    id: offer,
    ...PRICES[offer],
    payAtChamber: payAtChamber(fee, offer),
    sms: offer !== "prebook",
    ...(offer === "plus" ? { days: plusDays() } : {}),
    testingCharge: config.pricing === "testing" ? TESTING_CHARGES[offer] : null,
  };
}

// Tidies the sentence the screen says it showed before paying (spaces squeezed, at most 500 characters),
// or gives null when none was sent.
export function tidyShownText(shownText: unknown): string | null {
  if (typeof shownText !== "string") return null;
  const tidy = shownText.replace(/\s+/g, " ").trim().slice(0, MAX_SHOWN_TEXT);
  return tidy || null;
}
