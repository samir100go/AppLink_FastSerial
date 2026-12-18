// Holding a spot and charging for it, shared by every booking that takes a payment:
// the old ৳2 booking (payment.ts), a Plus member's booking (member.ts) and pre-book only (prebook.ts).
// ⚠️ With the real Applink, chargeBalance TAKES THE MONEY AT ONCE (one step, no payment code), so a booking is
// charged at most once: a second tap gets the first booking back, and nothing is ever charged again to "retry".
// The serial number comes only from Applink's payment result (confirm.ts).
import { config } from "../config.js";
import {
  ApplinkError,
  chargeBalance,
  checkPaymentCode,
  newPaymentId,
  PRACTICE_NO_BALANCE_NUMBER,
} from "../applink/client.js";
import type { PaymentResultMessage } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { settlePayment } from "./confirm.js";
import { BookingProblem, note, problemFromApplink } from "./http.js";

// How long a spot is held while the payment starts (and, if Applink sends a payment code, while it's typed).
export const HOLD_MINUTES = 5;
// Wrong payment codes allowed per booking.
const MAX_CODE_TRIES = 5;
// In practice mode, how long until our pretend Applink sends its payment result.
const PRACTICE_PAYMENT_DELAY_MS = 2000;
// A second tap for the same doctor and day within this time, while the first payment is on its way,
// gets the first booking back instead of a second charge.
const SAME_PAYMENT_WINDOW_MS = 10 * 60_000;

// Wrong payment codes per booking, in memory.
const codeTries = new Map<string, number>();

export type BookingRow = {
  id: string;
  patient_id: string | null;
  phone: string | null;
  status: string;
  offer: string;
  amount: number | string;
  payment_id: string;
  payment_reference: string | null;
  payer_address: string | null;
  serial_number: number | null;
  failure: string | null;
  booking_pass_hash: string | null;
  pay_at_chamber: number | string | null;
  created_at: string;
};

export const BOOKING_FIELDS =
  "id, patient_id, phone, status, offer, amount, payment_id, payment_reference, payer_address, serial_number, failure, booking_pass_hash, pay_at_chamber, created_at";
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Finds a booking by its id, or answers not_found (also for a badly written id).
export async function findBookingById(bookingId: unknown): Promise<BookingRow> {
  if (typeof bookingId !== "string" || !ID_PATTERN.test(bookingId)) throw new BookingProblem(404, "not_found");
  const { data, error } = await db.from("bookings").select(BOOKING_FIELDS).eq("id", bookingId).maybeSingle();
  failIfError(error, "find booking");
  if (!data) throw new BookingProblem(404, "not_found");
  return data as BookingRow;
}

// Changes a booking, but only if it is still in one of the expected states
// (so a late answer can never undo a confirmed booking).
export async function setStatus(bookingId: string, fromStates: string[], changes: Record<string, unknown>): Promise<void> {
  const { error } = await db.from("bookings").update(changes).eq("id", bookingId).in("status", fromStates);
  failIfError(error, "update booking");
}

// Says how a booking stands, in the words the screens use: waiting, confirmed (with the serial) or failed.
export function describe(booking: BookingRow): { status: string; serialNumber?: number; error?: string } {
  if (booking.status === "confirmed") return { status: "confirmed", serialNumber: booking.serial_number ?? undefined };
  if (booking.status === "failed") return { status: "failed", error: booking.failure ?? "payment_failed" };
  if (booking.status === "expired") return { status: "failed", error: "code_expired" };
  if (booking.status === "cancelled") return { status: "failed", error: "cancelled" }; // cancelled by SMS
  return { status: "waiting" };
}

// Checks the doctor and day the screen sent, and gives back the doctor's fee (the chamber amounts need it).
export async function checkDoctorAndDay(doctorId: unknown, date: unknown): Promise<{ doctorId: string; date: string; fee: number }> {
  if (typeof doctorId !== "string" || !/^[a-z0-9-]{1,80}$/.test(doctorId)) throw new BookingProblem(400, "bad_request");
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new BookingProblem(400, "bad_request");
  }
  const { data, error } = await db.from("doctors").select("fee").eq("id", doctorId).maybeSingle();
  failIfError(error, "find doctor");
  if (!data) throw new BookingProblem(404, "not_found");
  return { doctorId, date, fee: Number(data.fee) };
}

// Finds a payment for the same doctor and day that is still on its way (started in the last 10 minutes,
// not confirmed or failed yet), for this patient or this typed number, so a double tap never charges twice.
export async function findPaymentOnItsWay(
  who: { patientId: string } | { phone: string },
  doctorId: string,
  day: string,
  offer: string,
): Promise<BookingRow | null> {
  let query = db
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("doctor_id", doctorId)
    .eq("day", day)
    .eq("offer", offer)
    .in("status", ["waiting_for_code", "waiting_for_payment"])
    .gte("created_at", new Date(Date.now() - SAME_PAYMENT_WINDOW_MS).toISOString());
  query = "patientId" in who ? query.eq("patient_id", who.patientId) : query.is("patient_id", null).eq("phone", who.phone);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(1);
  failIfError(error, "find a payment on its way");
  return (data?.[0] as BookingRow | undefined) ?? null;
}

// Holds a spot for 5 minutes and saves the booking with its offer details. Answers day_full / day_closed
// (409) or not_found when the spot can't be held. Gives back the booking id and its payment id.
export async function holdSpot(input: {
  patientId: string | null;
  phone: string | null;
  doctorId: string;
  date: string;
  offer: "basic" | "plus" | "prebook" | "member";
  amount: number;
  paidAhead: number | null;
  discount: number | null;
  payAtChamber: number | null;
  consentText: string | null;
  passHash?: string | null;
}): Promise<{ bookingId: string; paymentId: string }> {
  const paymentId = newPaymentId();
  const { data, error } = await db.rpc("hold_offer_spot", {
    p_patient: input.patientId,
    p_phone: input.phone,
    p_doctor: input.doctorId,
    p_day: input.date,
    p_offer: input.offer,
    p_amount: input.amount,
    p_payment_id: paymentId,
    p_minutes: HOLD_MINUTES,
    p_paid_ahead: input.paidAhead,
    p_discount: input.discount,
    p_pay_at_chamber: input.payAtChamber,
    p_consent: input.consentText,
    p_pass_hash: input.passHash ?? null,
  });
  failIfError(error, "hold a spot");
  const held = (data as { booking_id: string | null; problem: string | null }[] | null)?.[0];
  if (!held?.booking_id) {
    const problem = held?.problem ?? "server_error";
    if (problem === "day_full" || problem === "day_closed") throw new BookingProblem(409, problem);
    if (problem === "unknown_doctor") throw new BookingProblem(404, "not_found");
    throw new BookingProblem(400, "bad_request");
  }
  return { bookingId: held.booking_id, paymentId };
}

// Practice mode only: pretends to be Applink sending its payment result a moment later, shaped like the
// real one (totalAmount with a small t). The practice number 01922222222 gets "Insufficient balance".
export function pretendApplinkPaymentResult(paymentId: string, phone: string | null, amount: number): void {
  const money = amount.toFixed(2);
  const message: PaymentResultMessage =
    phone === PRACTICE_NO_BALANCE_NUMBER
      ? { externalTrxId: paymentId, statusCode: "E1378", statusDetail: "Insufficient balance.", paidAmount: "0", totalAmount: money, balanceDue: money }
      : { externalTrxId: paymentId, statusCode: "S1000", statusDetail: "Practice payment (no real money)", paidAmount: money, totalAmount: money, balanceDue: "0" };
  setTimeout(() => {
    settlePayment(message).catch((error: unknown) =>
      note(`Practice payment result failed: ${error instanceof Error ? error.message : String(error)}`),
    );
  }, PRACTICE_PAYMENT_DELAY_MS);
}

// Charges a held booking ONCE (real Applink: the money is taken now) and gives back whether a payment code
// is needed. `payer` is the Applink address to charge. If Applink answers E1951 for it ("format invalid or
// unregistered", e.g. a plain number) and `retryPayer` is given, it finds another address (the hidden ID)
// and charges that instead: the refused first try took no money. `practiceCode`: in practice mode, use
// the payment-code step (pre-book only, the plan); otherwise practice copies today's real one-step charge.
export async function chargeHeldBooking(input: {
  bookingId: string;
  paymentId: string;
  payer: string;
  amount: number;
  phone: string | null;
  allowCode: boolean;
  practiceCode?: boolean;
  retryPayer?: () => Promise<string | null>;
}): Promise<{ needsCode: boolean }> {
  let { payer, paymentId } = input;
  let codeReference: string | null;
  try {
    try {
      ({ codeReference } = await chargeBalance({ subscriberId: payer, amount: String(input.amount), paymentId }));
    } catch (firstError) {
      if (!(firstError instanceof ApplinkError) || firstError.statusCode !== "E1951" || !input.retryPayer) throw firstError;
      const other = await input.retryPayer();
      if (!other) throw firstError;
      // A new payment ID for the second try, saved first so Applink's payment result always finds the booking.
      paymentId = newPaymentId();
      payer = other;
      await setStatus(input.bookingId, ["waiting_for_code"], { payment_id: paymentId });
      note("Plain number refused (E1951): charging the number's hidden ID instead");
      ({ codeReference } = await chargeBalance({ subscriberId: payer, amount: String(input.amount), paymentId }));
    }
  } catch (applinkError) {
    if (!(applinkError instanceof ApplinkError)) {
      // No answer from Applink: the money may or may not have been taken. Keep the spot and let
      // Applink's payment result decide (never charge again to "retry").
      await setStatus(input.bookingId, ["waiting_for_code"], { status: "waiting_for_payment", payer_address: payer });
      note("No answer from Applink while charging: waiting for its payment result");
      return { needsCode: false };
    }
    // Applink said no (an E... code): nothing was taken, so free the spot.
    const problem = problemFromApplink(applinkError, "charge for a serial");
    await setStatus(input.bookingId, ["waiting_for_code"], { status: "failed", failure: problem.code });
    throw problem;
  }

  const needsCode =
    config.applinkMode === "real" ? codeReference !== null && input.allowCode : !!input.practiceCode && codeReference !== null;
  if (config.applinkMode === "real" && codeReference !== null && !input.allowCode) {
    // Applink sent a payment code, which this kind of booking can't take: no money moved (the code was never typed).
    await setStatus(input.bookingId, ["waiting_for_code"], { status: "failed", failure: "payment_failed" });
    note("Applink asked for a payment code, which this booking doesn't support: nothing charged");
    throw new BookingProblem(400, "payment_failed");
  }
  if (needsCode) {
    await setStatus(input.bookingId, ["waiting_for_code"], { payment_reference: codeReference, payer_address: payer });
    note("Payment code sent: waiting for the patient to type it");
  } else {
    await setStatus(input.bookingId, ["waiting_for_code"], { status: "waiting_for_payment", payer_address: payer });
    note("Charged: waiting for Applink's payment result");
    if (config.applinkMode === "practice") pretendApplinkPaymentResult(paymentId, input.phone, input.amount);
  }
  return { needsCode };
}

// Checks a payment code the patient typed (only when the charge answered needsCode: true): keeps the spot,
// asks Applink to check the code (this moves the money), then waits for Applink's payment result.
// For a booking that needs no code, it just answers how the booking stands (so older screens keep working).
export async function checkCodeForBooking(booking: BookingRow, codeTyped: unknown): Promise<{ status: string; serialNumber?: number }> {
  if (booking.status !== "waiting_for_code" || !booking.payment_reference || !booking.payer_address) {
    const now = describe(booking);
    if (now.status === "failed") throw new BookingProblem(400, now.error === "code_expired" ? "code_expired" : now.error ?? "payment_failed");
    return now;
  }
  const code = typeof codeTyped === "string" ? codeTyped.replace(/\s/g, "") : "";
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
    await checkPaymentCode({ requestCorrelator: booking.payment_reference, code, subscriberId: booking.payer_address });
  } catch (applinkError) {
    if (!(applinkError instanceof ApplinkError)) {
      // No answer: the money may or may not have moved. Keep the spot and wait for Applink's payment result.
      await setStatus(booking.id, ["waiting_for_code"], { status: "waiting_for_payment" });
      note("No answer while checking a payment code: waiting for Applink's payment result");
      return { status: "waiting" };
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
  if (config.applinkMode === "practice") pretendApplinkPaymentResult(booking.payment_id, booking.phone, Number(booking.amount));
  return describe(await findBookingById(booking.id));
}
