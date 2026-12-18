// Which ways to pre-book this patient may choose, with every amount worked out by the server (Part 2, step 5).
//   GET /offers?doctorId=nusrat-jahan&date=2026-12-10  (+ "Authorization: Bearer <pass>" if the phone has one)
//   → {"fee":1500,"member":null,"offers":[{"id":"plus",...},{"id":"prebook",...}]}
//   → a Plus member: {"fee":1500,"member":{"plusUntil":"2026-12-09T16:00:00Z","phoneEnding":"678"},"offers":[{"id":"member",...}]}
// Each offer: id, priceBeforeTax, shownPrice, exactPrice, discount, payAtChamber, sms, days (Plus only),
// testingCharge ({amount, per} while PRICING=testing, else null). Pre-book only is left out when switched off.
// An unknown or old pass is simply treated as "not a member" (no error).
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { db, failIfError } from "../db.js";
import { BookingProblem } from "./http.js";
import { activeMembership } from "./memberships.js";
import { describeOffer } from "./offerSettings.js";
import { findPatientByPass, passFromHeader } from "./signIn.js";

// Finds whether the phone's pass belongs to a Plus member: gives the end date and the number's last 3 digits.
async function memberFromPass(req: Request): Promise<{ plusUntil: string; phoneEnding: string } | null> {
  const pass = passFromHeader(req.headers.authorization);
  if (!pass) return null;
  const patient = await findPatientByPass(pass);
  if (!patient) return null;
  const membership = await activeMembership(patient.id);
  return membership ? { plusUntil: membership.endsAt, phoneEnding: patient.phone.slice(-3) } : null;
}

// Answers the offers for one doctor (the fee decides what's left to pay at the chamber).
async function offers(req: Request, res: Response): Promise<void> {
  const doctorId = typeof req.query.doctorId === "string" ? req.query.doctorId : "";
  const date = typeof req.query.date === "string" ? req.query.date : "";
  if (!/^[a-z0-9-]{1,80}$/.test(doctorId)) throw new BookingProblem(400, "bad_request");
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))) throw new BookingProblem(400, "bad_request");
  const { data, error } = await db.from("doctors").select("fee").eq("id", doctorId).maybeSingle();
  failIfError(error, "find doctor");
  if (!data) throw new BookingProblem(404, "not_found");
  const fee = Number(data.fee);

  const member = await memberFromPass(req);
  const list = member
    ? [describeOffer("member", fee)]
    : [describeOffer("plus", fee), ...(config.prebookOn ? [describeOffer("prebook", fee)] : [])];
  res.json({ fee, member, offers: list });
}

// The offers address (no sign-in needed).
export const offerRoutes = Router();
offerRoutes.get("/offers", offers);
