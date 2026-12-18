// The old ৳2 booking (offer "basic"), for signed-in patients. It stays until the screens switch to the
// two offers (Plus / pre-book only), then goes away.
// ⚠️ With the real Applink, "Pay" CHARGES THE PATIENT AT ONCE (one step, no payment code; found 28 Nov).
//   POST /pay/start       {"doctorId":"nusrat-jahan","date":"2026-12-03"}
//                         → {"bookingId":"...","amount":2,"needsCode":false,"status":"waiting"}
//   POST /pay/check-code  {"bookingId":"...","code":"123456"} (only needed when needsCode was true;
//                         otherwise it just answers how the booking stands, so older screens keep working)
// How a booking stands: GET /bookings/<id> (status.ts). The serial comes from Applink's payment result (confirm.ts).
import { Router, type Request, type Response } from "express";
import { BookingProblem, note } from "./http.js";
import { checkCodeForBooking, checkDoctorAndDay, chargeHeldBooking, findBookingById, findPaymentOnItsWay, holdSpot } from "./charge.js";
import { RateLimit } from "./limits.js";
import { requirePatient, type SignedInPatient } from "./signIn.js";

// What one old-style serial costs, in Taka. Decided on the server, never taken from the website.
const SERIAL_PRICE = 2;

// Each payment takes real money, so: at most 5 per patient in 15 minutes.
const startsPerPatient = new RateLimit(5, 15);

// Gives the signed-in patient that requirePatient found.
function patientOf(res: Response): SignedInPatient {
  return res.locals.patient as SignedInPatient;
}

// "Pay ৳2": holds a spot for 5 minutes, then charges the patient (real Applink: the money is taken now).
async function start(req: Request, res: Response): Promise<void> {
  const patient = patientOf(res);
  const { doctorId, date } = await checkDoctorAndDay(req.body?.doctorId, req.body?.date);
  const onItsWay = await findPaymentOnItsWay({ patientId: patient.id }, doctorId, date, "basic");
  if (onItsWay) {
    note(`Second "Pay" for ${doctorId} on ${date} while the first is on its way: no second charge`);
    const needsCode = onItsWay.status === "waiting_for_code" && !!onItsWay.payment_reference;
    res.json({ bookingId: onItsWay.id, amount: Number(onItsWay.amount), needsCode, status: "waiting" });
    return;
  }
  if (!startsPerPatient.tryUse(patient.id)) throw new BookingProblem(429, "too_many_tries");

  const { bookingId, paymentId } = await holdSpot({
    patientId: patient.id,
    phone: patient.phone,
    doctorId,
    date,
    offer: "basic",
    amount: SERIAL_PRICE,
    paidAhead: null,
    discount: null,
    payAtChamber: null,
    consentText: null,
  });
  const { needsCode } = await chargeHeldBooking({
    bookingId,
    paymentId,
    payer: patient.subscriberId,
    amount: SERIAL_PRICE,
    phone: patient.phone,
    allowCode: true,
  });
  note(`Old-style ৳2 booking for ${doctorId} on ${date}${needsCode ? ": payment code sent" : ""}`);
  res.json({ bookingId, amount: SERIAL_PRICE, needsCode, status: "waiting" });
}

// "Here's my payment code" (only when "Pay" answered needsCode: true). For other bookings it just answers
// how the booking stands.
async function checkCode(req: Request, res: Response): Promise<void> {
  const booking = await findBookingById(req.body?.bookingId);
  if (booking.patient_id !== patientOf(res).id) throw new BookingProblem(404, "not_found");
  res.json(await checkCodeForBooking(booking, req.body?.code));
}

// The two old payment addresses; each needs a signed-in patient.
export const paymentRoutes = Router();
paymentRoutes.post("/pay/start", requirePatient, start);
paymentRoutes.post("/pay/check-code", requirePatient, checkCode);
