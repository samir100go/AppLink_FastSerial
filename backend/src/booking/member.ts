// A FastSerial Plus member's next serials (Part 2, step 8): one payment each, with SMS.
//   POST /member/book {"doctorId","date","shownText"} with "Authorization: Bearer <pass>"
//        → {"bookingId","status":"waiting"}; then GET /bookings/<id> until "confirmed" (serial + SMS)
// Not a member (no Plus, or it ended) → 403 not_member, and the screen shows the two offers again.
// ⚠️ With the real Applink this CHARGES AT ONCE (testing ৳2 = ৳2.78 with tax; ৳10 = ৳13.90 at launch).
import { Router, type Request, type Response } from "express";
import { checkDoctorAndDay, chargeHeldBooking, findPaymentOnItsWay, holdSpot } from "./charge.js";
import { BookingProblem, note } from "./http.js";
import { RateLimit } from "./limits.js";
import { activeMembership } from "./memberships.js";
import { bookingAmounts, chargeAmount, tidyShownText } from "./offerSettings.js";
import { requirePatient, type SignedInPatient } from "./signIn.js";

// Each booking takes real money, so: at most 5 per member in 15 minutes.
const booksPerMember = new RateLimit(5, 15);

// "Book for ৳13.90": checks the patient is a member, holds the spot, and charges once.
async function book(req: Request, res: Response): Promise<void> {
  const patient = res.locals.patient as SignedInPatient;
  const shownText = tidyShownText(req.body?.shownText);
  if (!shownText) throw new BookingProblem(400, "bad_request");
  const { doctorId, date, fee } = await checkDoctorAndDay(req.body?.doctorId, req.body?.date);
  if (!(await activeMembership(patient.id))) throw new BookingProblem(403, "not_member");

  const onItsWay = await findPaymentOnItsWay({ patientId: patient.id }, doctorId, date, "member");
  if (onItsWay) {
    note(`Member booking for ${doctorId} on ${date} tapped twice: no second charge`);
    res.json({ bookingId: onItsWay.id, status: "waiting" });
    return;
  }
  if (!booksPerMember.tryUse(patient.id)) throw new BookingProblem(429, "too_many_tries");

  const amounts = bookingAmounts(fee, "member");
  const amount = chargeAmount();
  const { bookingId, paymentId } = await holdSpot({
    patientId: patient.id,
    phone: patient.phone,
    doctorId,
    date,
    offer: "member",
    amount,
    paidAhead: amounts.paidAhead,
    discount: amounts.discount,
    payAtChamber: amounts.payAtChamber,
    consentText: shownText,
  });
  await chargeHeldBooking({ bookingId, paymentId, payer: patient.subscriberId, amount, phone: patient.phone, allowCode: false });
  note(`Member booking for ${doctorId} on ${date}: charged ৳${amount}`);
  res.json({ bookingId, status: "waiting" });
}

// The member booking address (signed-in patients only).
export const memberRoutes = Router();
memberRoutes.post("/member/book", requirePatient, book);
