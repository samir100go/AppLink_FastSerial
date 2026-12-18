// FastSerial Plus (Part 2, step 7): pre-book by starting an Applink subscription.
//   POST /plus/send-code  {"phone","doctorId","date","shownText"} → {"signInId","holdMinutes":5}
//        holds the spot for 5 minutes, then Applink texts the sign-in code (no money moves yet)
//   POST /plus/check-code {"signInId","code"}
//        → {"pass","phoneEnding","bookingId","status":"waiting"}   (Plus is starting)
//        → {"pass","phoneEnding","alreadyMember":true,"plusUntil"} (this number already has Plus: no new
//          charge, the held spot is freed, the screen shows the member offer)
// ⚠️ With the real Applink, a right code STARTS THE PAID SUBSCRIPTION (today ৳1/day + tax). The serial is
// given when Applink confirms it (REGISTERED notice, memberships.ts); the screen polls GET /bookings/<id>.
import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { checkSignInCode, PRACTICE_NO_SUBSCRIPTION_NUMBER, practiceIdFor, sendSignInCode, withoutTel } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { checkDoctorAndDay, HOLD_MINUTES, holdSpot, setStatus } from "./charge.js";
import { BookingProblem, note, problemFromApplink } from "./http.js";
import { activateBySubscriber, activeMembership, startMembership } from "./memberships.js";
import { bookingAmounts, tidyShownText } from "./offerSettings.js";
import { hideNumber, isBanglalink, toLocalNumber } from "./phone.js";
import { allowCodeRequest, createPass, savePatient } from "./signIn.js";
import { onSubscriptionChange } from "./subscribers.js";

// Applink's sign-in codes last 5 minutes; we forget a Plus sign-in after that too.
const CODE_LIFETIME_MS = 5 * 60_000;
// Wrong codes allowed per sign-in.
const MAX_CODE_TRIES = 5;
// In practice mode, how long until our pretend Applink says "subscription started".
const PRACTICE_NOTICE_DELAY_MS = 2000;

// Plus sign-ins waiting for their code, in memory: the Applink reference never leaves the server.
type PendingPlus = { phone: string; referenceNo: string; expiresAt: number; tries: number; bookingId: string; consentText: string };
const pending = new Map<string, PendingPlus>();

// Throws away Plus sign-ins whose 5 minutes are over.
function forgetExpired(): void {
  const now = Date.now();
  for (const [id, signIn] of pending) if (signIn.expiresAt < now) pending.delete(id);
}

// Practice mode only: pretends to be Applink sending "subscription started" (REGISTERED) a moment later,
// through the same receiver code the real notice uses. The practice number 01933333333 never gets one.
function pretendRegisteredNotice(subscriberId: string, phone: string): void {
  if (phone === PRACTICE_NO_SUBSCRIPTION_NUMBER) return;
  setTimeout(() => {
    onSubscriptionChange({ subscriberId: withoutTel(subscriberId), status: "REGISTERED", frequency: "daily" }).catch((error: unknown) =>
      note(`Practice sign-up notice failed: ${error instanceof Error ? error.message : String(error)}`),
    );
  }, PRACTICE_NOTICE_DELAY_MS);
}

// "Choose Plus": checks everything, holds the spot for 5 minutes, then asks Applink to text the sign-in code.
async function sendCode(req: Request, res: Response): Promise<void> {
  const phone = toLocalNumber(req.body?.phone);
  if (!phone) throw new BookingProblem(400, "bad_number");
  if (!isBanglalink(phone)) throw new BookingProblem(400, "not_banglalink");
  const shownText = tidyShownText(req.body?.shownText);
  if (!shownText) throw new BookingProblem(400, "bad_request");
  const { doctorId, date, fee } = await checkDoctorAndDay(req.body?.doctorId, req.body?.date);
  allowCodeRequest(phone, req.ip);
  forgetExpired();

  const amounts = bookingAmounts(fee, "plus");
  const { bookingId } = await holdSpot({
    patientId: null,
    phone,
    doctorId,
    date,
    offer: "plus",
    amount: 0, // Plus is paid through Applink's subscription, not a charge from us
    paidAhead: amounts.paidAhead,
    discount: amounts.discount,
    payAtChamber: amounts.payAtChamber,
    consentText: shownText,
  });

  let referenceNo: string;
  try {
    referenceNo = await sendSignInCode(phone);
  } catch (error) {
    await setStatus(bookingId, ["waiting_for_code"], { status: "failed", failure: "code_not_sent" });
    throw problemFromApplink(error, "send a Plus sign-in code");
  }
  const signInId = randomUUID();
  pending.set(signInId, { phone, referenceNo, expiresAt: Date.now() + CODE_LIFETIME_MS, tries: 0, bookingId, consentText: shownText });
  note(`Plus: spot held for ${doctorId} on ${date}, sign-in code sent to ${hideNumber(phone)}`);
  res.json({ signInId, holdMinutes: HOLD_MINUTES });
}

// "Here's my code": Applink checks it (and starts the subscription), then the patient is saved and gets a
// pass. A number that already has Plus gets alreadyMember; everyone else waits for Applink's REGISTERED.
async function checkCode(req: Request, res: Response): Promise<void> {
  const signInId = typeof req.body?.signInId === "string" ? req.body.signInId : "";
  const code = typeof req.body?.code === "string" ? req.body.code.replace(/\s/g, "") : "";
  const signIn = pending.get(signInId);
  if (!signIn || signIn.expiresAt < Date.now()) {
    pending.delete(signInId);
    if (signIn) await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "expired", failure: "code_expired" });
    throw new BookingProblem(400, "code_expired");
  }
  if (!/^\d{4,8}$/.test(code)) throw new BookingProblem(400, "wrong_code");
  signIn.tries += 1;
  if (signIn.tries > MAX_CODE_TRIES) {
    pending.delete(signInId);
    await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "failed", failure: "too_many_tries" });
    throw new BookingProblem(429, "too_many_tries");
  }

  // Before the code starts a paid subscription: is the spot still ours? (The 5-minute hold may have run out.)
  const { data: holdProblem, error } = await db.rpc("renew_hold", { p_booking: signIn.bookingId, p_minutes: HOLD_MINUTES });
  failIfError(error, "keep the spot");
  if (holdProblem === "day_full") {
    pending.delete(signInId);
    await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "failed", failure: "day_full" });
    throw new BookingProblem(409, "day_full");
  }
  if (holdProblem) {
    pending.delete(signInId);
    throw new BookingProblem(400, "code_expired"); // the booking isn't waiting any more: start again
  }

  let subscriberId: string;
  let subscriptionStatus: string;
  try {
    ({ subscriberId, subscriptionStatus } = await checkSignInCode(signIn.referenceNo, code));
  } catch (error) {
    const problem = problemFromApplink(error, "check a Plus sign-in code");
    if (problem.code === "code_expired") {
      pending.delete(signInId);
      await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "expired", failure: "code_expired" });
    }
    throw problem;
  }
  pending.delete(signInId);
  if (config.applinkMode === "practice") subscriberId = practiceIdFor(signIn.phone); // see practiceIdFor
  const patientId = await savePatient(signIn.phone, subscriberId, signIn.consentText);
  const pass = await createPass(patientId);
  const phoneEnding = signIn.phone.slice(-3);

  const member = await activeMembership(patientId);
  if (member) {
    // Already has Plus: no new membership, and the held spot is freed (the screen books it as a member).
    await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "failed", failure: "already_member", patient_id: patientId });
    note(`Plus: ${hideNumber(signIn.phone)} already has Plus, showing the member offer`);
    res.json({ pass, phoneEnding, alreadyMember: true, plusUntil: member.endsAt });
    return;
  }

  await startMembership({ patientId, subscriberId, bookingId: signIn.bookingId, consentText: signIn.consentText });
  await setStatus(signIn.bookingId, ["waiting_for_code"], { status: "waiting_for_payment", patient_id: patientId, payer_address: subscriberId });
  note(`Plus: code right for ${hideNumber(signIn.phone)}, waiting for Applink to confirm the subscription`);
  if (config.applinkMode === "practice") pretendRegisteredNotice(subscriberId, signIn.phone);
  else if (subscriptionStatus.toUpperCase() === "REGISTERED") await activateBySubscriber(subscriberId); // already on: no notice will come
  res.json({ pass, phoneEnding, bookingId: signIn.bookingId, status: "waiting" });
}

// The two FastSerial Plus addresses.
export const plusRoutes = Router();
plusRoutes.post("/plus/send-code", sendCode);
plusRoutes.post("/plus/check-code", checkCode);
