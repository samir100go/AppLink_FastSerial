// "How does my booking stand?" — the waiting screen asks every 2 seconds, for every kind of booking.
//   GET /bookings/<id> with "Authorization: Bearer <pass>" (a signed-in patient's own booking)
//                      or "Authorization: Bearer <bookingPass>" (a pre-book only booking)
//   → {"status":"waiting"|"confirmed"|"failed","serialNumber":16,"error":"...","offer":"plus"|"prebook"|"member"|"basic",
//      "payAtChamber":1303,"sms":true}
// For a Plus booking whose Applink notice is late, asking also makes the server check with Applink (memberships.ts).
import { Router, type Request, type Response } from "express";
import { db, failIfError } from "../db.js";
import { describe, findBookingById, type BookingRow } from "./charge.js";
import { BookingProblem, note } from "./http.js";
import { checkLatePlusBooking } from "./memberships.js";
import { findPatientByPass, hashPass, passFromHeader } from "./signIn.js";

// Finds the booking if the pass in the header may see it: the patient's sign-in pass for their own booking,
// or the booking's own one-time pass. Otherwise signed_out (no pass) or not_found.
async function bookingForPass(req: Request): Promise<BookingRow> {
  const pass = passFromHeader(req.headers.authorization);
  if (!pass) throw new BookingProblem(401, "signed_out");
  const booking = await findBookingById(req.params.bookingId);
  if (booking.booking_pass_hash && booking.booking_pass_hash === hashPass(pass)) return booking;
  const patient = await findPatientByPass(pass);
  if (!patient) throw new BookingProblem(401, "signed_out");
  if (booking.patient_id !== patient.id) throw new BookingProblem(404, "not_found");
  return booking;
}

// What's left to pay at the chamber: saved with offer bookings; for the old ৳2 booking, the fee minus ৳2.
async function chamberAmount(booking: BookingRow): Promise<number | null> {
  if (booking.pay_at_chamber != null) return Number(booking.pay_at_chamber);
  const { data, error } = await db.from("bookings").select("doctors (fee)").eq("id", booking.id).single();
  failIfError(error, "find fee");
  const fee = (data?.doctors as unknown as { fee: number } | null)?.fee;
  return fee == null ? null : Math.max(0, fee - Number(booking.amount));
}

// Answers how the booking stands, with its offer, what's left at the chamber and whether an SMS comes.
async function status(req: Request, res: Response): Promise<void> {
  let booking = await bookingForPass(req);
  if (booking.offer === "plus" && booking.status === "waiting_for_payment") {
    try {
      await checkLatePlusBooking(booking.id, booking.phone);
      booking = await findBookingById(booking.id);
    } catch (error) {
      note(`Couldn't check a late Plus booking: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  res.json({
    ...describe(booking),
    offer: booking.offer,
    payAtChamber: await chamberAmount(booking),
    sms: booking.offer !== "prebook",
  });
}

// The status address (the pass decides who may see which booking).
export const statusRoutes = Router();
statusRoutes.get("/bookings/:bookingId", status);
