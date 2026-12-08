// Payment for a booking (step 5), for signed-in patients only.
// ⚠️ With the real Applink, "Pay" CHARGES THE PATIENT AT ONCE: for our app, Applink's payment call takes the
// money in one step, with no payment code (found 28 Nov). Applink's docs describe a second step with a
// payment code; if Applink ever answers with a code reference again, the code step below still works.
//   POST /pay/start       {"doctorId":"nusrat-jahan","date":"2026-12-03"}
//                         → {"bookingId":"...","amount":2,"needsCode":false,"status":"waiting"}
//   POST /pay/check-code  {"bookingId":"...","code":"123456"} (only needed when needsCode was true;
//                         otherwise it just answers how the booking stands, so older screens keep working)
//                         → {"status":"waiting"} or {"status":"confirmed","serialNumber":16}
//   GET  /bookings/<id>   → {"status":"waiting"|"confirmed"|"failed","serialNumber":16,"error":"..."}
// The serial number is only given when Applink's payment result says the money arrived (confirm.ts).
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { ApplinkError, chargeBalance, checkPaymentCode, newPaymentId, PRACTICE_NO_BALANCE_NUMBER } from "../applink/client.js";
import type { PaymentResultMessage } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { settlePayment } from "./confirm.js";
import { BookingProblem, note, problemFromApplink } from "./http.js";
import { RateLimit } from "./limits.js";
import { requirePatient, type SignedInPatient } from "./signIn.js";

// What one serial costs, in Taka. Decided on the server, never taken from the website.
const SERIAL_PRICE = 2;
// How long a spot is held while the payment starts (and, if Applink sends a payment code, while it's typed).
const HOLD_MINUTES = 5;
// Wrong payment codes allowed per booking.
const MAX_CODE_TRIES = 5;
// In practice mode, how long until our pretend Applink says "the money arrived".
const PRACTICE_PAYMENT_DELAY_MS = 2000;
// A second "Pay" tap for the same doctor and day within this time gets the first booking back,
// instead of a second charge.
const SAME_PAYMENT_WINDOW_MS = 10 * 60_000;

// Each payment takes real money, so: at most 5 per patient in 15 minutes.
const startsPerPatient = new RateLimit(5, 15);
// Wrong payment codes per booking, in memory.
const codeTries = new Map<string, number>();

type BookingRow = {
  id: string;
  patient_id: string;
  status: string;
  amount: number | string;
  payment_id: string;
  payment_reference: string | null;
  serial_number: number | null;
  failure: string | null;
};

const BOOKING_FIELDS = "id, patient_id, status, amount, payment_id, payment_reference, serial_number, failure";
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Gives the signed-in patient that requirePatient found.
function patientOf(res: Response): SignedInPatient {
  return res.locals.patient as SignedInPatient;
}

// Finds one of this patient's bookings, or answers not_found (also for someone else's booking).
async function findBooking(bookingId: unknown, patientId: string): Promise<BookingRow> {
  if (typeof bookingId !== "string" || !ID_PATTERN.test(bookingId)) throw new BookingProblem(404, "not_found");
  const { data, error } = await db.from("bookings").select(BOOKING_FIELDS).eq("id", bookingId).maybeSingle();
  failIfError(error, "find booking");
  if (!data || data.patient_id !== patientId) throw new BookingProblem(404, "not_found");
  return data as BookingRow;
}

// Finds this patient's payment for the same doctor and day that is still on its way (started in the
// last 10 minutes, not confirmed or failed yet), so a double tap on "Pay" never charges twice.
async function findPaymentOnItsWay(patientId: string, doctorId: string, day: string): Promise<BookingRow | null> {
  const { data, error } = await db
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("patient_id", patientId)
    .eq("doctor_id", doctorId)
    .eq("day", day)
    .in("status", ["waiting_for_code", "waiting_for_payment"])
    .gte("created_at", new Date(Date.now() - SAME_PAYMENT_WINDOW_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  failIfError(error, "find a payment on its way");
  return (data?.[0] as BookingRow | undefined) ?? null;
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

// The answer to "Pay": the booking, its amount, and whether the patient must type a payment code.
function payAnswer(booking: { id: string; amount: number | string; needsCode: boolean }) {
  return { bookingId: booking.id, amount: Number(booking.amount), needsCode: booking.needsCode, status: "waiting" };
}

// Practice mode only: pretends to be Applink sending its payment result a moment later, shaped like the
// real one (totalAmount with a small t). The practice number 01922222222 gets "Insufficient balance".
function pretendApplinkPaymentResult(paymentId: string, phone: string): void {
  const noBalance = phone === PRACTICE_NO_BALANCE_NUMBER;
  const message: PaymentResultMessage = noBalance
    ? { externalTrxId: paymentId, statusCode: "E1378", statusDetail: "Insufficient balance.", paidAmount: "0", totalAmount: SERIAL_PRICE.toFixed(2), balanceDue: SERIAL_PRICE.toFixed(2) }
    : { externalTrxId: paymentId, statusCode: "S1000", statusDetail: "Practice payment (no real money)", paidAmount: SERIAL_PRICE.toFixed(2), totalAmount: SERIAL_PRICE.toFixed(2), balanceDue: "0" };
  setTimeout(() => {
    settlePayment(message).catch((error: unknown) =>
      note(`Practice payment result failed: ${error instanceof Error ? error.message : String(error)}`),
    );
  }, PRACTICE_PAYMENT_DELAY_MS);
}

// "Pay ৳2": holds a spot for 5 minutes, then charges the patient (real Applink: the money is taken now).
// The serial number comes when Applink's payment result arrives; the screen asks GET /bookings/<id>.
async function start(req: Request, res: Response): Promise<void> {
  const patient = patientOf(res);
  const doctorId = typeof req.body?.doctorId === "string" ? req.body.doctorId : "";
  const date = typeof req.body?.date === "string" ? req.body.date : "";
  if (!/^[a-z0-9-]{1,80}$/.test(doctorId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new BookingProblem(400, "bad_request");
  }
  const onItsWay = await findPaymentOnItsWay(patient.id, doctorId, date);
  if (onItsWay) {
    note(`Second "Pay" for ${doctorId} on ${date} while the first is on its way: no second charge`);
    res.json(payAnswer({ ...onItsWay, needsCode: config.applinkMode === "real" && !!onItsWay.payment_reference }));
    return;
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
  const bookingId = held.booking_id;

  let codeReference: string | null;
  try {
    ({ codeReference } = await chargeBalance({ subscriberId: patient.subscriberId, amount: String(SERIAL_PRICE), paymentId }));
  } catch (applinkError) {
    if (!(applinkError instanceof ApplinkError)) {
      // No answer from Applink: the money may or may not have been taken. Keep the spot and let
      // Applink's payment result decide (never charge again to "retry").
      await setStatus(bookingId, ["waiting_for_code"], { status: "waiting_for_payment" });
      note("No answer from Applink while charging: waiting for its payment result");
      res.json(payAnswer({ id: bookingId, amount: SERIAL_PRICE, needsCode: false }));
      return;
    }
    // Applink said no (an E... code): nothing was taken, so free the spot.
    const problem = problemFromApplink(applinkError, "charge for a serial");
    await setStatus(bookingId, ["waiting_for_code"], { status: "failed", failure: problem.code });
    throw problem;
  }

  // Real Applink: a payment code is needed only if Applink sent a code reference (for our app it never
  // does). Practice mode copies today's real Applink (one step), although the practice Applink sends one.
  const needsCode = config.applinkMode === "real" && codeReference !== null;
  if (needsCode) {
    await setStatus(bookingId, ["waiting_for_code"], { payment_reference: codeReference });
    note(`Payment code sent for ${doctorId} on ${date}`);
  } else {
    await setStatus(bookingId, ["waiting_for_code"], { status: "waiting_for_payment" });
    note(`Charged for ${doctorId} on ${date}: waiting for Applink's payment result`);
    if (config.applinkMode === "practice") pretendApplinkPaymentResult(paymentId, patient.phone);
  }
  res.json(payAnswer({ id: bookingId, amount: SERIAL_PRICE, needsCode }));
}

// "Here's my payment code" (only when "Pay" answered needsCode: true): keeps the spot, asks Applink to
// check the code (this moves the money), then waits for Applink's payment result, which gives the serial.
// For a booking that needs no code, it just answers how the booking stands.
async function checkCode(req: Request, res: Response): Promise<void> {
  const patient = patientOf(res);
  const booking = await findBooking(req.body?.bookingId, patient.id);
  if (booking.status !== "waiting_for_code" || !booking.payment_reference) {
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
  if (config.applinkMode === "practice") pretendApplinkPaymentResult(booking.payment_id, patient.phone);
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
