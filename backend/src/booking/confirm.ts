// Step 6: when Applink's payment result arrives ("the money arrived"), give the booking its serial number
// and text the patient a confirmation from 21213. Called by the payment-results receiver
// (applink/callbacks.ts), in practice mode by charge.ts (which pretends to be Applink), and for FastSerial Plus
// by memberships.ts when Applink confirms the subscription. Pre-book only bookings get no SMS (the patient
// isn't subscribed, so Applink can't text them; the serial is shown on screen).
// Safe to run twice for the same payment: the second time nothing happens (no second SMS).
import { sendSms } from "../applink/client.js";
import type { PaymentResultMessage } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { canStillCancel } from "./cancel.js";
import { note } from "./http.js";
import { cancelInfoSms, confirmationSms } from "./smsTexts.js";

// Looks up the booking's doctor and patient, and texts the patient their serial, then in a second SMS how to
// cancel it (Plus and member bookings, until the chamber opens). A failed SMS is only logged: the booking
// stays confirmed, and the patient also sees the serial on screen.
async function sendConfirmationSms(bookingId: string, serialNumber: number): Promise<void> {
  const { data, error } = await db
    .from("bookings")
    .select("day, amount, offer, pay_at_chamber, cancel_number, doctors (name, chamber_start, chamber_end, address, fee), patients (subscriber_id)")
    .eq("id", bookingId)
    .single();
  failIfError(error, "find booking for SMS");
  const doctor = data!.doctors as unknown as { name: string; chamber_start: number; chamber_end: number; address: string; fee: number };
  const patient = data!.patients as unknown as { subscriber_id: string } | null;
  if (data!.offer === "prebook" || !patient) {
    note(`Serial #${serialNumber} is pre-book only: no SMS (shown on screen)`);
    return;
  }
  const text = confirmationSms({
    serialNumber,
    doctorName: doctor.name,
    day: data!.day as string,
    chamberStart: doctor.chamber_start,
    chamberEnd: doctor.chamber_end,
    address: doctor.address,
    fee: doctor.fee,
    paid: Number(data!.amount),
    payAtChamber: data!.pay_at_chamber == null ? null : Number(data!.pay_at_chamber),
  });
  try {
    await sendSms(patient.subscriber_id, text);
    note(`Confirmation SMS sent for serial #${serialNumber}`);
    if (data!.cancel_number != null && canStillCancel(data!.day as string, doctor.chamber_start)) {
      await sendSms(patient.subscriber_id, cancelInfoSms({ doctorName: doctor.name, day: data!.day as string, cancelNumber: data!.cancel_number as number }));
      note(`How-to-cancel SMS sent for serial #${serialNumber}`);
    }
  } catch (smsError) {
    note(`An SMS for serial #${serialNumber} failed: ${smsError instanceof Error ? smsError.message : String(smsError)}`);
  }
}

// Marks a booking as failed (only if it's still waiting), so its spot is free again.
async function markFailed(paymentId: string, failure: string): Promise<void> {
  const { error } = await db
    .from("bookings")
    .update({ status: "failed", failure })
    .eq("payment_id", paymentId)
    .in("status", ["waiting_for_code", "waiting_for_payment"]);
  failIfError(error, "mark booking failed");
}

// Gives a paid (or, for Plus, subscribed) booking its serial number and texts the patient. Gives false when
// no booking has this payment ID. Safe to call twice: the second time nothing happens (no second SMS).
export async function confirmBooking(paymentId: string, paid: number | null): Promise<boolean> {
  const { data, error } = await db.rpc("confirm_booking", { p_payment_id: paymentId, p_paid: paid });
  failIfError(error, "confirm booking");
  const row = (data as { booking_id: string; serial_number: number; newly_confirmed: boolean }[] | null)?.[0];
  if (!row) return false;
  if (!row.newly_confirmed) return true; // Applink sent the same result twice; already handled.
  note(`Booking confirmed: serial #${row.serial_number}`);
  await sendConfirmationSms(row.booking_id, row.serial_number);
  return true;
}

// Handles one payment result from Applink: S... = paid → serial number + SMS; E... = failed → spot freed;
// anything else (P = partly paid) is only logged, for a person to look at.
export async function settlePayment(message: PaymentResultMessage): Promise<void> {
  const paymentId = typeof message.externalTrxId === "string" ? message.externalTrxId.trim() : "";
  if (!paymentId) {
    note("Payment result without a payment ID: ignored");
    return;
  }
  const code = String(message.statusCode ?? "");
  const balanceDue = Number(message.balanceDue ?? 0);

  if (code.startsWith("S") && !(balanceDue > 0)) {
    // The real Applink spells it totalAmount (small t); its docs say TotalAmount.
    const paid = Number(message.paidAmount ?? message.totalAmount ?? message.TotalAmount);
    const found = await confirmBooking(paymentId, Number.isFinite(paid) ? paid : null);
    if (!found) note("Payment result for a payment we don't know: ignored");
    return;
  }

  if (code.startsWith("E")) {
    const failure = /balance/i.test(String(message.statusDetail ?? "")) ? "not_enough_balance" : "payment_failed";
    await markFailed(paymentId, failure);
    note(`Payment failed (${code}): booking marked ${failure}`);
    return;
  }

  note(`Payment result ${code || "(no code)"} with balance due ${message.balanceDue ?? "?"}: left for a person to check`);
}
