// Pre-book only (Part 2, step 10): no sign-in, no subscription, one payment; the serial is shown on screen
// (no SMS: Applink only texts subscribers).
//   POST /prebook/start      {"phone","doctorId","date","shownText"} → {"bookingId","bookingPass","needsCode"}
//        ⚠️ with the real Applink this CHARGES THE TYPED NUMBER AT ONCE (testing ৳2 = ৳2.78; ৳13.90 at launch)
//   POST /prebook/check-code {"bookingId","code"} with "Authorization: Bearer <bookingPass>"
//        (only when needsCode is true: practice mode, or if Applink ever sends payment codes)
//   How it stands: GET /bookings/<id> with the bookingPass (status.ts).
// Switched on with PREBOOK_ONLY=on (the user's choice); off → 403 offer_off. No extra locks (the user's choice,
// 3 Dec): with no sign-in and no payment code, anyone could charge any Banglalink number. Revisit before going
// fully live.
import { randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { findHiddenId, toApplinkAddress } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { checkCodeForBooking, checkDoctorAndDay, chargeHeldBooking, findBookingById, findPaymentOnItsWay, holdSpot } from "./charge.js";
import { BookingProblem, note } from "./http.js";
import { bookingAmounts, chargeAmount, tidyShownText } from "./offerSettings.js";
import { hideNumber, isBanglalink, toLocalNumber } from "./phone.js";
import { hashPass, passFromHeader } from "./signIn.js";

// Finds a pre-book only booking from its id and the one-time pass in the Authorization header,
// or answers signed_out (no pass) / not_found (wrong pass or someone else's booking).
export async function bookingFromPass(req: Request, bookingId: unknown) {
  const pass = passFromHeader(req.headers.authorization);
  if (!pass) throw new BookingProblem(401, "signed_out");
  const booking = await findBookingById(bookingId);
  if (!booking.booking_pass_hash || booking.booking_pass_hash !== hashPass(pass)) throw new BookingProblem(404, "not_found");
  return booking;
}

// "Pay ৳13.90 & book": checks everything, holds the spot, and charges the typed number once.
// Real Applink: the plain number first; if Applink refuses it (E1951), the number's hidden ID (the user's
// choice Q1 A, 8 Dec). Practice mode: the payment-code step, so the screens can test it (needsCode true).
async function start(req: Request, res: Response): Promise<void> {
  if (!config.prebookOn) throw new BookingProblem(403, "offer_off");
  const phone = toLocalNumber(req.body?.phone);
  if (!phone) throw new BookingProblem(400, "bad_number");
  if (!isBanglalink(phone)) throw new BookingProblem(400, "not_banglalink");
  const shownText = tidyShownText(req.body?.shownText);
  if (!shownText) throw new BookingProblem(400, "bad_request");
  const { doctorId, date, fee } = await checkDoctorAndDay(req.body?.doctorId, req.body?.date);

  // A double tap while the first payment is on its way gets the first booking back (no second charge),
  // with a fresh pass for this screen.
  const onItsWay = await findPaymentOnItsWay({ phone }, doctorId, date, "prebook");
  const bookingPass = randomBytes(32).toString("base64url");
  if (onItsWay) {
    const { error } = await db.from("bookings").update({ booking_pass_hash: hashPass(bookingPass) }).eq("id", onItsWay.id);
    failIfError(error, "renew booking pass");
    note(`Pre-book only for ${doctorId} on ${date} tapped twice: no second charge`);
    res.json({ bookingId: onItsWay.id, bookingPass, needsCode: onItsWay.status === "waiting_for_code" && !!onItsWay.payment_reference });
    return;
  }

  const amounts = bookingAmounts(fee, "prebook");
  const amount = chargeAmount();
  const { bookingId, paymentId } = await holdSpot({
    patientId: null,
    phone,
    doctorId,
    date,
    offer: "prebook",
    amount,
    paidAhead: amounts.paidAhead,
    discount: amounts.discount,
    payAtChamber: amounts.payAtChamber,
    consentText: shownText,
    passHash: hashPass(bookingPass),
  });
  const { needsCode } = await chargeHeldBooking({
    bookingId,
    paymentId,
    payer: toApplinkAddress(phone),
    amount,
    phone,
    allowCode: true,
    practiceCode: true,
    retryPayer: () => findHiddenId(phone),
  });
  note(`Pre-book only for ${doctorId} on ${date} by ${hideNumber(phone)}: charged ৳${amount}${needsCode ? " (payment code sent)" : ""}`);
  res.json({ bookingId, bookingPass, needsCode });
}

// "Here's my payment code" (only when start answered needsCode: true).
async function checkCode(req: Request, res: Response): Promise<void> {
  const booking = await bookingFromPass(req, req.body?.bookingId);
  res.json(await checkCodeForBooking(booking, req.body?.code));
}

// The two pre-book only addresses (no sign-in).
export const prebookRoutes = Router();
prebookRoutes.post("/prebook/start", start);
prebookRoutes.post("/prebook/check-code", checkCode);
