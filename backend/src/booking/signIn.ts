// Sign-in for booking (step 4): the patient types their Banglalink number, Applink texts a code,
// the patient types the code, and Applink subscribes them to FastSerial (today ৳1/day + tax, set by Applink).
// The phone then keeps a sign-in pass, so next time it skips straight to paying.
//   POST /sign-in/send-code   {"phone":"01912345678","shownText":"..."} → {"signInId":"..."}
//                             (shownText, optional: the exact words on the number screen, max 500 characters)
//   POST /sign-in/check-code  {"signInId":"...","code":"123456"} → {"pass":"...","phoneEnding":"678"}
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import { checkSignInCode, sendSignInCode, toSubscriberAddress } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { BookingProblem, note, problemFromApplink } from "./http.js";
import { RateLimit } from "./limits.js";
import { hideNumber, isBanglalink, toLocalNumber } from "./phone.js";

// Applink requires us to save what the patient saw when they agreed to join. The screens send the exact
// words as shownText. Screens from before 8 Dec don't, so for them we save the words those screens showed
// (frontend/src/data/words.ts phoneTitle + phoneHint as of 3 Dec).
const OLD_SCREEN_TEXT = "Enter your Banglalink number. We'll text you a code to sign in. Joining FastSerial is free.";
// The longest shownText we keep.
const MAX_SHOWN_TEXT = 500;

// Applink's sign-in codes last 5 minutes; we forget a sign-in after that too.
const CODE_LIFETIME_MS = 5 * 60_000;
// Wrong codes allowed per sign-in before the patient must ask for a new code.
const MAX_CODE_TRIES = 5;

// Limits: per number, 3 codes in 15 minutes; per internet address, 10 codes an hour.
const codesPerNumber = new RateLimit(3, 15);
const codesPerAddress = new RateLimit(10, 60);

// Sign-ins waiting for their code, kept in memory: the Applink reference never leaves the server.
type PendingSignIn = { phone: string; referenceNo: string; expiresAt: number; tries: number; consentText: string };
const pending = new Map<string, PendingSignIn>();

// The patient the pass belongs to, available to the payment addresses after requirePatient.
export type SignedInPatient = { id: string; phone: string; subscriberId: string };

// Makes the scrambled copy (hash) of a pass that the database keeps. The pass itself is never saved,
// so even someone who saw the database couldn't sign in as a patient.
function hashPass(pass: string): string {
  return createHash("sha256").update(pass).digest("hex");
}

// Tidies the words the screen says it showed (spaces squeezed, at most 500 characters), or gives the
// old screens' words when none were sent.
function consentTextFrom(shownText: unknown): string {
  const tidy = typeof shownText === "string" ? shownText.replace(/\s+/g, " ").trim().slice(0, MAX_SHOWN_TEXT) : "";
  return tidy || OLD_SCREEN_TEXT;
}

// Throws away sign-ins whose 5 minutes are over.
function forgetExpired(): void {
  const now = Date.now();
  for (const [id, signIn] of pending) if (signIn.expiresAt < now) pending.delete(id);
}

// Saves the patient (or updates a returning one) with their newest Applink ID ("tel:" + the hidden ID)
// and a fresh consent record.
async function savePatient(phone: string, subscriberId: string, consentText: string): Promise<string> {
  const { data, error } = await db
    .from("patients")
    .upsert(
      { phone, subscriber_id: toSubscriberAddress(subscriberId), consent_text: consentText, consented_at: new Date().toISOString() },
      { onConflict: "phone" },
    )
    .select("id")
    .single();
  failIfError(error, "save patient");
  return data!.id as string;
}

// Makes a new sign-in pass for a patient: a long random word the phone keeps.
async function createPass(patientId: string): Promise<string> {
  const pass = randomBytes(32).toString("base64url");
  const { error } = await db.from("sign_in_passes").insert({ pass_hash: hashPass(pass), patient_id: patientId });
  failIfError(error, "save sign-in pass");
  return pass;
}

// "Text me a code": checks the number, then asks Applink to send the sign-in code.
async function sendCode(req: Request, res: Response): Promise<void> {
  const phone = toLocalNumber(req.body?.phone);
  if (!phone) throw new BookingProblem(400, "bad_number");
  if (!isBanglalink(phone)) throw new BookingProblem(400, "not_banglalink");
  if (!codesPerAddress.tryUse(req.ip ?? "unknown") || !codesPerNumber.tryUse(phone)) {
    throw new BookingProblem(429, "too_many_tries");
  }
  forgetExpired();

  let referenceNo: string;
  try {
    referenceNo = await sendSignInCode(phone);
  } catch (error) {
    throw problemFromApplink(error, "send a sign-in code");
  }
  const signInId = randomUUID();
  pending.set(signInId, {
    phone,
    referenceNo,
    expiresAt: Date.now() + CODE_LIFETIME_MS,
    tries: 0,
    consentText: consentTextFrom(req.body?.shownText),
  });
  note(`Sign-in code sent to ${hideNumber(phone)}`);
  res.json({ signInId });
}

// "Is this code right?": asks Applink, which subscribes the patient; then saves them and gives the phone a pass.
async function checkCode(req: Request, res: Response): Promise<void> {
  const signInId = typeof req.body?.signInId === "string" ? req.body.signInId : "";
  const code = typeof req.body?.code === "string" ? req.body.code.replace(/\s/g, "") : "";
  const signIn = pending.get(signInId);
  if (!signIn || signIn.expiresAt < Date.now()) {
    pending.delete(signInId);
    throw new BookingProblem(400, "code_expired");
  }
  if (!/^\d{4,8}$/.test(code)) throw new BookingProblem(400, "wrong_code");
  signIn.tries += 1;
  if (signIn.tries > MAX_CODE_TRIES) {
    pending.delete(signInId);
    throw new BookingProblem(429, "too_many_tries");
  }

  let subscriberId: string;
  try {
    ({ subscriberId } = await checkSignInCode(signIn.referenceNo, code));
  } catch (error) {
    const problem = problemFromApplink(error, "check a sign-in code");
    if (problem.code === "code_expired") pending.delete(signInId);
    throw problem;
  }
  pending.delete(signInId);
  const patientId = await savePatient(signIn.phone, subscriberId, signIn.consentText);
  const pass = await createPass(patientId);
  note(`Signed in and subscribed: ${hideNumber(signIn.phone)}`);
  res.json({ pass, phoneEnding: signIn.phone.slice(-3) });
}

// Finds the signed-in patient from the "Authorization: Bearer <pass>" header and keeps them in
// res.locals.patient. No pass, or an unknown one, is answered with 401 signed_out.
export async function requirePatient(req: Request, res: Response, next: NextFunction): Promise<void> {
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(req.headers.authorization ?? "");
  if (!match) throw new BookingProblem(401, "signed_out");
  const passHash = hashPass(match[1]);
  const { data, error } = await db
    .from("sign_in_passes")
    .select("patient_id, patients (id, phone, subscriber_id)")
    .eq("pass_hash", passHash)
    .maybeSingle();
  failIfError(error, "find sign-in pass");
  const patient = data?.patients as unknown as { id: string; phone: string; subscriber_id: string } | null;
  if (!patient) throw new BookingProblem(401, "signed_out");
  res.locals.patient = { id: patient.id, phone: patient.phone, subscriberId: patient.subscriber_id } satisfies SignedInPatient;
  void db.from("sign_in_passes").update({ last_used_at: new Date().toISOString() }).eq("pass_hash", passHash).then();
  next();
}

// The two sign-in addresses.
export const signInRoutes = Router();
signInRoutes.post("/sign-in/send-code", sendCode);
signInRoutes.post("/sign-in/check-code", checkCode);
