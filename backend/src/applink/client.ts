// Talks to Applink for FastSerial: sign-in codes (OTP, which also subscribes the patient),
// payments (CaaS) and SMS.
// ⚠️ For our app, Applink's payment call TAKES THE MONEY AT ONCE (one step, no payment code; found 28 Nov).
// Applink's docs describe a second step with a payment code; checkPaymentCode is kept for that case.
// In practice mode it talks to the fake Applink on this computer instead (see APPLINK_MODE in .env).
// Adapted from the official Applink plugin's TypeScript template. SERVER ONLY: it sends our API key.
import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import type {
  ApplinkAnswer,
  ChargeAnswer,
  PaymentCheckAnswer,
  SignInCheckAnswer,
  SignInCodeAnswer,
  SmsAnswer,
  SubscriberCountAnswer,
  SubscriptionChangeAnswer,
  SubscriptionStatusAnswer,
} from "./types.js";

// A request to Applink never waits longer than this.
const TIMEOUT_MS = 15_000;

// Our public web address, sent to Applink as "where the sign-in code was asked for".
// Change it to the website's address once the website is live on Vercel.
const OUR_WEB_ADDRESS = "https://20-205-33-144.sslip.io";

// Applink codes that mean Applink itself had a temporary problem (trying again later may work).
const TEMPORARY_CODES = new Set(["E1318", "E1319", "E1341", "E1601", "E1602", "E1603"]);

// In practice mode, typing one of these codes makes the practice Applink answer with a problem,
// so every error screen can be tested. Any other code works. Never used with the real Applink.
export const PRACTICE_CODES: Record<string, string> = {
  "000000": "E1850", // wrong code
  "111111": "E1851", // code expired
  "222222": "E1326", // not enough balance
};

// In practice mode, a patient signed in with this number "has no balance": their payment result says
// E1378 "Insufficient balance", the way the real Applink answered on 28 Nov. Never used with the real Applink.
export const PRACTICE_NO_BALANCE_NUMBER = "01922222222";

// In practice mode, a FastSerial Plus sign-up with this number never gets Applink's "subscription started"
// notice, and the status lookup says UNREGISTERED, so the booking fails with subscription_failed.
export const PRACTICE_NO_SUBSCRIPTION_NUMBER = "01933333333";

// In practice mode, asking for a sign-in code for this number fails the way the real Applink
// did on 27 Nov (E1603, "temporary system error"), to test the "Applink isn't answering" screen.
export const PRACTICE_APPLINK_DOWN_NUMBER = "01900000000";

// An Applink answer that wasn't a success, e.g. E1850 (wrong code). The code tells the caller what happened.
export class ApplinkError extends Error {
  readonly statusCode: string;
  readonly statusDetail: string;

  // Keeps Applink's code and explanation together with which request failed.
  constructor(statusCode: string, statusDetail: string, what: string) {
    super(`Applink ${what}: [${statusCode}] ${statusDetail}`);
    this.name = "ApplinkError";
    this.statusCode = statusCode;
    this.statusDetail = statusDetail;
  }

  // True when Applink itself had a temporary problem.
  get isTemporary(): boolean {
    return TEMPORARY_CODES.has(this.statusCode);
  }
}

// Turns a typed number (01912345678, +8801912345678, 008801912345678) into Applink's form,
// tel:8801912345678. An address that already starts with "tel:" (like a subscriberId) is kept as it is.
export function toApplinkAddress(numberOrId: string): string {
  const trimmed = (numberOrId ?? "").trim();
  if (!trimmed) throw new Error("Empty phone number");
  if (trimmed.toLowerCase().startsWith("tel:")) return `tel:${trimmed.slice(4).replace(/[\s+]/g, "")}`;
  let digits = trimmed.replace(/[\s()-]/g, "").replace(/^\+/, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `880${digits.slice(1)}`;
  return `tel:${digits}`;
}

// The practice Applink gives every sign-in the same sample ID (tel:8801416177301), which would mix up practice
// tests of different numbers. So in practice mode each number gets its own made-up ID, "tel:practice-8801...".
export function practiceIdFor(phone: string): string {
  return `tel:practice-${toApplinkAddress(phone).slice(4)}`;
}

// True for an ID that only exists in practice mode (made-up, or the practice Applink's sample ID).
export function isPracticeId(id: string): boolean {
  const bare = withoutTel(id);
  return bare.startsWith("practice-") || bare === "8801416177301";
}

// Removes the "tel:" in front of an Applink ID. Applink's sign-up notices send the hidden ID without it,
// while incoming SMS and our own requests use "tel:" + the ID, so IDs are always compared without it.
export function withoutTel(id: string): string {
  return (id ?? "").trim().replace(/^tel:/i, "");
}

// Gives Applink's address for a subscriber ID we got from Applink (hidden or not): always "tel:" + the ID.
// Unlike toApplinkAddress, it never treats the ID as a phone number, so a hidden ID that happens to start
// with "0" or "+" is sent exactly as Applink gave it.
export function toSubscriberAddress(id: string): string {
  const bare = withoutTel(id);
  if (!bare) throw new Error("Empty subscriber ID");
  return `tel:${bare}`;
}

// Makes a new unique payment ID (Applink calls it externalTrxId). Save it BEFORE starting the payment,
// so Applink's payment result can always be matched to the booking, even if an answer gets lost.
export function newPaymentId(): string {
  return randomUUID().replace(/-/g, "");
}

// Turns an amount like "2" or "2.5" into Applink's money format, "2.00" or "2.50".
function toMoney(amount: string): string {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!match || Number(amount) <= 0) throw new Error(`Amount must be a positive number like "2", got "${amount}"`);
  return `${match[1]}.${(match[2] ?? "").padEnd(2, "0")}`;
}

// In practice mode, gives the practice Applink's "answer with this problem" prefix for a typed
// code or number (see PRACTICE_CODES). Gives "" for everything else, and always "" in real mode.
function practicePrefix(trigger: string | undefined): string {
  if (config.applinkMode !== "practice" || !trigger) return "";
  const code = PRACTICE_CODES[trigger];
  if (code) return `/fail-${code}`;
  if (trigger === toApplinkAddress(PRACTICE_APPLINK_DOWN_NUMBER)) return "/fail-E1603";
  return "";
}

// Sends one request to Applink with our app ID and key added, and gives back the answer.
// Applink says "HTTP 200" even when something failed, so success is decided by statusCode:
// S1000, or one of the codes in `alsoFine` (like P1003, "payment code sent").
async function send<T extends ApplinkAnswer>(
  what: string,
  path: string,
  body: Record<string, unknown>,
  options: { alsoFine?: string[]; practiceTrigger?: string } = {},
): Promise<T> {
  const answer = await post<T>(what, path, body, options.practiceTrigger);
  const statusCode = String(answer?.statusCode ?? "");
  if (statusCode === "S1000" || options.alsoFine?.includes(statusCode)) return answer;
  throw new ApplinkError(statusCode || "UNKNOWN", String(answer?.statusDetail ?? ""), what);
}

// Sends one request to Applink with our app ID and key added, and gives back Applink's answer as it is,
// whatever its statusCode (send() decides success; findHiddenId needs the answer of a refused request).
async function post<T extends ApplinkAnswer>(what: string, path: string, body: Record<string, unknown>, practiceTrigger?: string): Promise<T> {
  const url = config.applinkBaseUrl + practicePrefix(practiceTrigger) + path;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json;charset=utf-8" },
    body: JSON.stringify({ ...config.applinkCredentials, ...body }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  let answer: T;
  try {
    answer = JSON.parse(text) as T;
  } catch {
    throw new Error(`Applink ${what}: the answer wasn't JSON (HTTP ${response.status})`);
  }
  return answer;
}

// Asks Applink how many people are subscribed. Sends no SMS and costs nothing,
// so it's our safest "can we reach Applink?" check.
export async function getSubscriberCount(): Promise<number> {
  const answer = await send<SubscriberCountAnswer>("subscriber count", "/subscription/query-base", {});
  return Number.parseInt(String(answer.baseSize ?? "0"), 10) || 0;
}

// Asks Applink to text a sign-in code to a number (in real mode this sends a real SMS).
// Gives back Applink's private reference for it, which stays on our server and is never sent to the phone.
export async function sendSignInCode(phone: string): Promise<string> {
  const subscriberId = toApplinkAddress(phone);
  const answer = await send<SignInCodeAnswer>(
    "send sign-in code",
    "/otp/request",
    {
      subscriberId,
      applicationMetaData: { client: "WEBAPP", device: "Mobile browser", os: "Web", appCode: OUR_WEB_ADDRESS },
    },
    { practiceTrigger: subscriberId },
  );
  if (!answer.referenceNo) throw new ApplinkError("UNKNOWN", "No referenceNo in the answer", "send sign-in code");
  return String(answer.referenceNo);
}

// Checks the sign-in code the patient typed. If it's right, Applink subscribes them to FastSerial by itself
// (today ৳1/day + tax; a REGISTERED notice arrives seconds later) and gives back their hidden subscriberId,
// which we use for payments and SMS from then on.
export async function checkSignInCode(
  referenceNo: string,
  code: string,
): Promise<{ subscriberId: string; subscriptionStatus: string }> {
  const answer = await send<SignInCheckAnswer>(
    "check sign-in code",
    "/otp/verify",
    { referenceNo, otp: code },
    { practiceTrigger: code },
  );
  if (!answer.subscriberId) throw new ApplinkError("UNKNOWN", "No subscriberId in the answer", "check sign-in code");
  return { subscriberId: String(answer.subscriberId), subscriptionStatus: String(answer.subscriptionStatus ?? "") };
}

// Charges the patient's Banglalink balance (CaaS). IN REAL MODE THIS TAKES REAL MONEY AT ONCE:
// only call it after the patient tapped "Pay" with the amount on screen, and never call it again to "retry".
// The payment ID must already be saved in our database, so Applink's payment result can be matched.
// The payment is only final when Applink's payment result message arrives (confirm.ts).
// Gives back codeReference: null when no payment code is needed (our app today: the money is already
// moving), or Applink's private requestCorrelator if Applink texted a payment code (its documented two steps).
export async function chargeBalance(input: {
  subscriberId: string;
  amount: string;
  paymentId: string;
}): Promise<{ codeReference: string | null }> {
  const answer = await send<ChargeAnswer>(
    "charge",
    "/caas/direct/debit",
    {
      externalTrxId: input.paymentId,
      amount: toMoney(input.amount),
      paymentInstrumentName: "Mobile Account", // with a space: "MobileAccount" gives E1371 here
      subscriberId: toSubscriberAddress(input.subscriberId),
      Currency: "BDT", // capital C, as Applink wants it here
    },
    { alsoFine: ["P1003"] },
  );
  return { codeReference: answer.requestCorrelator ? String(answer.requestCorrelator) : null };
}

// Checks a payment code the patient typed (CaaS step 2), only when chargeBalance gave a codeReference
// (never for our app today). In real mode THIS MOVES REAL MONEY.
// It isn't the end: the payment is only final when Applink's payment result message arrives.
// Never start the payment again to "retry" — that would be a second payment.
export async function checkPaymentCode(input: { requestCorrelator: string; code: string; subscriberId: string }): Promise<void> {
  await send<PaymentCheckAnswer>(
    "check payment code",
    "/caas/otp/verify",
    { referenceNo: input.requestCorrelator, otp: input.code, sourceAddress: toSubscriberAddress(input.subscriberId) },
    { practiceTrigger: input.code },
  );
}

// Sends an SMS to one patient. It comes from our default sender address, 21213. With number masking on,
// it must go to the patient's LATEST hidden ID (the plain number gives E1951).
export async function sendSms(subscriberId: string, message: string): Promise<void> {
  const answer = await send<SmsAnswer>("send SMS", "/sms/send", {
    version: "1.0",
    message,
    destinationAddresses: [toSubscriberAddress(subscriberId)],
  });
  const forPatient = answer.destinationResponses?.[0];
  if (forPatient?.statusCode && forPatient.statusCode !== "S1000") {
    throw new ApplinkError(forPatient.statusCode, String(forPatient.statusDetail ?? ""), "send SMS");
  }
}

// Asks Applink whether a subscriber's subscription is on: gives REGISTERED, UNREGISTERED, INITIAL,
// PENDING CONFIRMATION ... (free, sends nothing). The real answer's list is called subscriberInfo
// (the docs say destinationResponses), so both are read.
export async function getSubscriptionStatus(subscriberId: string): Promise<string> {
  const answer = await send<SubscriptionStatusAnswer>("subscription status", "/subscription/getSubscriberChargingInfo", {
    subscriberIds: [toSubscriberAddress(subscriberId)],
  });
  const entry = (answer.subscriberInfo ?? answer.destinationResponses ?? [])[0];
  return String(entry?.subscriptionStatus ?? "").toUpperCase().replace(/\.$/, "");
}

// Stops a subscription (FastSerial Plus ends): Applink stops charging it and texts the patient that they
// left. Needs the LATEST hidden ID (it changes on every re-join). Worked live on 30 Nov.
export async function unsubscribe(subscriberId: string): Promise<void> {
  await send<SubscriptionChangeAnswer>("stop subscription", "/subscription/send", {
    subscriberId: toSubscriberAddress(subscriberId),
    action: "0",
  });
}

// Finds the hidden ID Applink uses for a typed number that may never have signed up (for pre-book only,
// the user's choice Q1 A, 8 Dec). With number masking on, Applink refuses an SMS to a plain number but
// shows the number's hidden ID in its refusal, and nothing reaches the person (found 28 Nov; the ID matched
// the latest sign-up on 30 Nov). A workaround, not a documented Applink feature. Gives null if it can't.
export async function findHiddenId(phone: string): Promise<string | null> {
  const plain = toApplinkAddress(phone);
  const answer = await post<SmsAnswer>("find hidden ID", "/sms/send", {
    version: "1.0",
    message: "FastSerial: we are booking your serial.",
    destinationAddresses: [plain],
    deliveryStatusRequest: "0",
  });
  const address = answer.destinationResponses?.[0]?.address;
  if (!address || withoutTel(address) === withoutTel(plain)) return null;
  return toSubscriberAddress(address);
}
