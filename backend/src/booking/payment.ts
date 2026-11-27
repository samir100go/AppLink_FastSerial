// Payment for a booking (step 5), for signed-in patients only:
//   POST /pay/start       {"doctorId":"nusrat-jahan","date":"2026-12-03"} → {"bookingId":"...","amount":2}
//   POST /pay/check-code  {"bookingId":"...","code":"123456"}             → {"status":"waiting"} or {"status":"confirmed","serialNumber":16}
//   GET  /bookings/<id>   → {"status":"waiting"|"confirmed"|"failed","serialNumber":16,"error":"..."}
// The serial number is only given when Applink's payment result says the money arrived (confirm.ts).
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { ApplinkError, checkPaymentCode, newPaymentId, startPayment } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { settlePayment } from "./confirm.js";
import { BookingProblem, note, problemFromApplink } from "./http.js";
import { RateLimit } from "./limits.js";
import { requirePatient, type SignedInPatient } from "./signIn.js";

// What one serial costs, in Taka. Decided on the server, never taken from the website.
const SERIAL_PRICE = 2;
// How long a spot is held while the patient types the payment code.
const HOLD_MINUTES = 5;
// Wrong payment codes allowed per booking.
const MAX_CODE_TRIES = 5;
// In practice mode, how long until our pretend Applink says "the money arrived".
const PRACTICE_PAYMENT_DELAY_MS = 2000;

// Each payment start makes Applink send an SMS, so: at most 5 per patient in 15 minutes.
const startsPerPatient = new RateLimit(5, 15);
// Wrong payment codes per booking, in memory.
const codeTries = new Map<string, number>();

type BookingRow = {
  id: string;
  patient_id: string;
  status: string;
  payment_id: string;
  payment_reference: string | null;
  serial_number: number | null;
  failure: string | null;
};

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Gives the signed-in patient that requirePatient found.
function patientOf(res: Response): SignedInPatient {
  return res.locals.patient as SignedInPatient;
}

// Finds one of this patient's bookings, or answers not_found (also for someone else's booking).
async function findBooking(bookingId: unknown, patientId: string): Promise<BookingRow> {
  if (typeof bookingId !== "string" || !ID_PATTERN.test(bookingId)) throw new BookingProblem(404, "not_found");
  const { data, error } = await db
    .from("bookings")
    .select("id, patient_id, status, payment_id, payment_reference, serial_number, failure")
    .eq("id", bookingId)
    .maybeSingle();
  failIfError(error, "find booking");
  if (!data || data.patient_id !== patientId) throw new BookingProblem(404, "not_found");
  return data as BookingRow;
}

// Changes a booking's status, but only if it is still in one of the expected states
// (so a late answer can never undo a confirmed booking).
async function setStatus(bookingId: string, fromStates: string[], changes: Record<string, unknown>): Promise<void> {
  const { error } = await db.from("bookings").update(changes).eq("id", bookingId).in("status", fromStates);
  failIfError(error, "update booking");
}

// Says how a booking stands, in the words the screens use.
function describe(booking: BookingRow): { status: string; serialNumber?: number; error?: string } {
  if (booking.status === "confirmed") return { status: "confirmed", serialNumber: booking.serial_number ?? undefined };
  if (booking.status === "failed") return { status: "failed", error: booking.failure ?? "payment_failed" };
  if (booking.status === "expired") return { status: "failed", error: "code_expired" };
  return { status: "waiting" };
}

// Practice mode only: pretends to be Applink sending "the money arrived" a moment later.
function pretendApplinkPaymentResult(paymentId: string): void {
  setTimeout(() => {
    settlePayment({
      externalTrxId: paymentId,
      statusCode: "S1000",
      statusDetail: "Practice payment (no real money)",
      paidAmount: SERIAL_PRICE.toFixed(2),
      TotalAmount: SERIAL_PRICE.toFixed(2),
      balanceDue: "0",
    }).catch((error: unknown) => note(`Practice payment result failed: ${error instanceof Error ? error.message : String(error)}`));
  }, PRACTICE_PAYMENT_DELAY_MS);
}

// "Pay ৳2": holds a spot for 5 minutes, then asks Applink to text the payment code.
async function start(req: Request, res: Response): Promise<void> {
  const patient = patientOf(res);
  const doctorId = typeof req.body?.doctorId === "string" ? req.body.doctorId : "";
  const date = typeof req.body?.date === "string" ? req.body.date : "";
  if (!/^[a-z0-9-]{1,80}$/.test(doctorId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new BookingProblem(400, "bad_request");
  }
  if (!startsPerPatient.tryUse(patient.id)) throw new BookingProblem(429, "too_many_tries");

  const paymentId = newPaymentId();
  const { data, error } = await db.rpc("hold_spot", {
    p_patient: patient.id,
    p_doctor: doctorId,
    p_day: date,
    p_amount: SERIAL_PRICE,
    p_payment_id: paymentId,
    p_minutes: HOLD_MINUTES,
  });
  failIfError(error, "hold a spot");
  const held = (data as { booking_id: string | null; problem: string | null }[] | null)?.[0];
  if (!held?.booking_id) {
    const problem = held?.problem ?? "server_error";
    if (problem === "day_full" || problem === "day_closed") throw new BookingProblem(409, problem);
    if (problem === "unknown_doctor") throw new BookingProblem(404, "not_found");
    throw new BookingProblem(400, "bad_request");
  }

  let paymentReference: string;
  try {
    paymentReference = await startPayment({ subscriberId: patient.subscriberId, amount: String(SERIAL_PRICE), paymentId });
  } catch (applinkError) {
    // No payment code was sent (or we can't know its reference), so no money can move: free the spot.
    const problem = problemFromApplink(applinkError, "start a payment");
    await setStatus(held.booking_id, ["waiting_for_code"], { status: "failed", failure: problem.code });
    throw problem;
  }
  await setStatus(held.booking_id, ["waiting_for_code"], { payment_reference: paymentReference });
  note(`Payment started for ${doctorId} on ${date}`);
  res.json({ bookingId: held.booking_id, amount: SERIAL_PRICE });
}

// "Here's my payment code": keeps the spot, asks Applink to check the code (this moves the money),
// then waits for Applink's payment result, which gives the serial number.
async function checkCode(req: Request, res: Response): Promise<void> {
  const patient = patientOf(res);
  const booking = await findBooking(req.body?.bookingId, patient.id);
  if (booking.status !== "waiting_for_code") {
    const now = describe(booking);
    if (now.status === "failed") throw new BookingProblem(400, now.error === "code_expired" ? "code_expired" : now.error ?? "payment_failed");
    res.json(now);
    return;
  }
  const code = typeof req.body?.code === "string" ? req.body.code.replace(/\s/g, "") : "";
  if (!/^\d{4,8}$/.test(code)) throw new BookingProblem(400, "wrong_code");
  const tries = (codeTries.get(booking.id) ?? 0) + 1;
  codeTries.set(booking.id, tries);
  if (tries > MAX_CODE_TRIES) {
    await setStatus(booking.id, ["waiting_for_code"], { status: "failed", failure: "too_many_tries" });
    throw new BookingProblem(429, "too_many_tries");
  }
  if (!booking.payment_reference) throw new BookingProblem(400, "code_expired");

  // Before any money moves: is the spot still ours? (The 5-minute hold may have run out.)
  const { data: holdProblem, error } = await db.rpc("renew_hold", { p_booking: booking.id, p_minutes: HOLD_MINUTES });
  failIfError(error, "keep the spot");
  if (holdProblem === "day_full") {
    await setStatus(booking.id, ["waiting_for_code"], { status: "failed", failure: "day_full" });
    throw new BookingProblem(409, "day_full");
  }

  try {
    await checkPaymentCode({ requestCorrelator: booking.payment_reference, code, subscriberId: patient.subscriberId });
  } catch (applinkError) {
    if (!(applinkError instanceof ApplinkError)) {
      // No answer: the money may or may not have moved. Keep the spot and wait for Applink's payment result.
      await setStatus(booking.id, ["waiting_for_code"], { status: "waiting_for_payment" });
      note("No answer while checking a payment code: waiting for Applink's payment result");
      res.json({ status: "waiting" });
      return;
    }
    const problem = problemFromApplink(applinkError, "check a payment code");
    if (problem.code === "code_expired") await setStatus(booking.id, ["waiting_for_code"], { status: "expired", failure: "code_expired" });
    if (problem.code === "not_enough_balance" || problem.code === "payment_failed") {
      await setStatus(booking.id, ["waiting_for_code"], { status: "failed", failure: problem.code });
    }
    throw problem;
  }

  codeTries.delete(booking.id);
  await setStatus(booking.id, ["waiting_for_code"], { status: "waiting_for_payment" });
  note("Payment code accepted: waiting for Applink's payment result");
  if (config.applinkMode === "practice") pretendApplinkPaymentResult(booking.payment_id);
  res.json(describe(await findBooking(booking.id, patient.id)));
}

// "Is my booking confirmed yet?" — the waiting screen asks this every 2 seconds.
async function status(req: Request, res: Response): Promise<void> {
  const booking = await findBooking(req.params.bookingId, patientOf(res).id);
  res.json(describe(booking));
}

// The three payment addresses; each needs a signed-in patient.
export const paymentRoutes = Router();
paymentRoutes.post("/pay/start", requirePatient, start);
paymentRoutes.post("/pay/check-code", requirePatient, checkCode);
paymentRoutes.get("/bookings/:bookingId", requirePatient, status);
