/*
  TEMPORARY (two-offer booking build, the user's choice 10B, 9 Dec): a pretend booking server that
  answers inside the browser, so the user can tap through the new booking screens on their Mac
  without starting the backend. No SMS, no money, nothing sent to our servers.
  It only switches on when BOTH are true: the setting NEXT_PUBLIC_BOOKING_MODE=pretend (frontend/.env.local)
  and the page is opened as localhost. So it can never answer on the live site.
  Delete this file (and its lines in bookingApi.ts) once the offer screens are finished.
  It answers like Backend 3's practice server. Practice codes: 000000 = wrong code, 111111 = expired.
  Practice numbers: 01900000000 = Banglalink not answering, 01933333333 = Plus never starts,
  01944444444 = already has Plus, 01922222222 = not enough balance (member or pre-book only),
  01955555555 = pre-book only asks for a payment code (like the practice server; real Applink doesn't).
  Payment code: 222222 = not enough balance.
  A number that finished Plus here is a "member" for 1 day (remembered in this browser).
*/
import { createClient } from "@supabase/supabase-js";

type PretendRequest = { body?: object; pass?: string };
type PretendReply = { status: number; answer: Record<string, unknown> };

// How long the pretend server "thinks" before answering, and before Banglalink "confirms"
const THINKING_MS = 600;
const CONFIRM_AFTER_MS = 2_500;

// The planned prices and today's testing charges, the same as the practice server's settings
const PRICES = {
  plus: { priceBeforeTax: 70, shownPrice: 97, exactPrice: 97.3, discount: 100, days: 1, charge: 1.39, per: "day" },
  prebook: { priceBeforeTax: 10, shownPrice: 14, exactPrice: 13.9, discount: 50, charge: 2.78, per: "booking" },
  member: { priceBeforeTax: 10, shownPrice: 14, exactPrice: 13.9, discount: 50, charge: 2.78, per: "booking" },
} as const;
type PriceId = keyof typeof PRICES;

const NUMBERS = { applinkDown: "01900000000", plusFails: "01933333333", alreadyMember: "01944444444", noBalance: "01922222222", asksCode: "01955555555" };
const MEMBERS_KEY = "fastserial-pretend-members"; // number → when their pretend Plus ends
const SERIALS_KEY = "fastserial-pretend-serials"; // booking id → serial number
const DAY_MS = 24 * 60 * 60_000;

// True only on the user's Mac with the pretend setting switched on
export function pretendModeOn(): boolean {
  if (process.env.NEXT_PUBLIC_BOOKING_MODE !== "pretend" || typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

// Waits a little, like a real server would
function think(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, THINKING_MS));
}

// Reads and writes the pretend server's memory in this browser
function readStore(key: string): Record<string, string | number> {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}
function writeStore(key: string, value: Record<string, string | number>) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

// When this number's pretend Plus ends, or null if it isn't a member
function memberUntil(phone: string): string | null {
  if (phone === NUMBERS.alreadyMember) return new Date(Date.now() + DAY_MS).toISOString();
  const until = readStore(MEMBERS_KEY)[phone];
  return typeof until === "string" && Date.parse(until) > Date.now() ? until : null;
}

// The number a pretend pass belongs to ("pretend-pass~01912345678"), or null
function passPhone(pass: string | undefined): string | null {
  return pass?.startsWith("pretend-pass~") ? pass.split("~")[1] : null;
}

// Reads a doctor's fee from our database (public, read-only key), so "Pay ৳X at the chamber" matches the doctor
async function doctorFee(doctorId: string): Promise<number | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await db.from("doctors").select("fee").eq("id", doctorId).maybeSingle();
  return typeof data?.fee === "number" ? data.fee : null;
}

// One offer as the server sends it
function offer(id: PriceId, fee: number) {
  const price = PRICES[id];
  return {
    id,
    priceBeforeTax: price.priceBeforeTax,
    shownPrice: price.shownPrice,
    exactPrice: price.exactPrice,
    discount: price.discount,
    payAtChamber: Math.max(fee - price.shownPrice - price.discount, 0),
    sms: id !== "prebook",
    ...(id === "plus" ? { days: PRICES.plus.days } : {}),
    testingCharge: { amount: price.charge, per: price.per },
  };
}

// GET /offers: a member gets only the member offer; everyone else Plus and pre-book only
async function offers(query: URLSearchParams, pass: string | undefined): Promise<PretendReply> {
  const fee = await doctorFee(query.get("doctorId") ?? "");
  if (fee === null) return { status: 404, answer: { error: "not_found" } };
  const phone = passPhone(pass);
  const until = phone ? memberUntil(phone) : null;
  if (phone && until) {
    return { status: 200, answer: { fee, member: { plusUntil: until, phoneEnding: phone.slice(-3) }, offers: [offer("member", fee)] } };
  }
  return { status: 200, answer: { fee, member: null, offers: [offer("plus", fee), offer("prebook", fee)] } };
}

// A booking id carries what the pretend server needs later: "pretend~plus~nusrat-jahan~01912345678~<time>"
function newBookingId(kind: PriceId, doctorId: string, phone: string): string {
  return ["pretend", kind, doctorId, phone, Date.now()].join("~");
}

// POST /plus/send-code: "texts" a code (nothing is sent) and holds the spot
function plusSendCode(body: Record<string, string>): PretendReply {
  if (!body.shownText) return { status: 400, answer: { error: "bad_request" } };
  if (body.phone === NUMBERS.applinkDown) return { status: 502, answer: { error: "applink_down" } };
  return { status: 200, answer: { signInId: ["pretend", body.phone, body.doctorId].join("~"), holdMinutes: 5 } };
}

// POST /plus/check-code: the code starts Plus and books, unless the number already has Plus
function plusCheckCode(body: Record<string, string>): PretendReply {
  if (body.code === "000000") return { status: 400, answer: { error: "wrong_code" } };
  if (body.code === "111111") return { status: 400, answer: { error: "code_expired" } };
  const [, phone = "", doctorId = ""] = (body.signInId ?? "").split("~");
  const pass = `pretend-pass~${phone}`;
  const until = memberUntil(phone);
  if (until) return { status: 200, answer: { pass, phoneEnding: phone.slice(-3), alreadyMember: true, plusUntil: until } };
  return { status: 200, answer: { pass, phoneEnding: phone.slice(-3), bookingId: newBookingId("plus", doctorId, phone), status: "waiting" } };
}

// POST /member/book: only for a member; the money is "taken" at this tap
function memberBook(body: Record<string, string>, pass: string | undefined): PretendReply {
  const phone = passPhone(pass);
  if (!phone || !memberUntil(phone)) return { status: 403, answer: { error: "not_member" } };
  if (!body.shownText) return { status: 400, answer: { error: "bad_request" } };
  return { status: 200, answer: { bookingId: newBookingId("member", body.doctorId, phone), status: "waiting" } };
}

// POST /prebook/start: no sign-in; the money is "taken" now (or a payment code is asked for, for 01955555555)
function prebookStart(body: Record<string, string>): PretendReply {
  if (!body.shownText) return { status: 400, answer: { error: "bad_request" } };
  if (body.phone === NUMBERS.applinkDown) return { status: 502, answer: { error: "applink_down" } };
  const bookingId = newBookingId("prebook", body.doctorId, body.phone);
  return { status: 200, answer: { bookingId, bookingPass: `pretend-booking-pass~${bookingId}`, needsCode: body.phone === NUMBERS.asksCode } };
}

// POST /prebook/check-code: the payment code (practice-style codes)
function prebookCheckCode(body: Record<string, string>): PretendReply {
  if (body.code === "000000") return { status: 400, answer: { error: "wrong_code" } };
  if (body.code === "111111") return { status: 400, answer: { error: "code_expired" } };
  if (body.code === "222222") return { status: 400, answer: { error: "not_enough_balance" } };
  return { status: 200, answer: { status: "waiting" } };
}

// GET /bookings/<id>: "waiting" for a moment, then confirmed with a serial number (or failed for the practice numbers)
async function bookingStatus(bookingId: string): Promise<PretendReply> {
  const [, kind, doctorId = "", phone = "", createdText = "0"] = bookingId.split("~");
  if (kind !== "plus" && kind !== "member" && kind !== "prebook") return { status: 404, answer: { error: "not_found" } };
  if (Date.now() - Number(createdText) < CONFIRM_AFTER_MS) return { status: 200, answer: { status: "waiting", offer: kind } };
  if (kind === "plus" && phone === NUMBERS.plusFails) return { status: 200, answer: { status: "failed", error: "subscription_failed", offer: kind } };
  if (kind !== "plus" && phone === NUMBERS.noBalance) return { status: 200, answer: { status: "failed", error: "not_enough_balance", offer: kind } };

  // The serial number: the next one for this browser, kept the same on every ask
  const serials = readStore(SERIALS_KEY);
  if (typeof serials[bookingId] !== "number") {
    serials[bookingId] = 16 + Object.keys(serials).length;
    writeStore(SERIALS_KEY, serials);
  }
  // A finished Plus makes the number a member for 1 day
  if (kind === "plus") writeStore(MEMBERS_KEY, { ...readStore(MEMBERS_KEY), [phone]: new Date(Date.now() + DAY_MS).toISOString() });
  const fee = (await doctorFee(doctorId)) ?? 0;
  const { payAtChamber, sms } = offer(kind, fee);
  return { status: 200, answer: { status: "confirmed", serialNumber: serials[bookingId], offer: kind, payAtChamber, sms } };
}

// Answers one request the way the booking server would (only the parts built so far)
export async function pretendAnswer(path: string, request: PretendRequest): Promise<PretendReply> {
  await think();
  const [route, queryText = ""] = path.replace("/api/booking", "").split("?");
  const body = (request.body ?? {}) as Record<string, string>;
  if (route === "/offers") return offers(new URLSearchParams(queryText), request.pass);
  if (route === "/plus/send-code") return plusSendCode(body);
  if (route === "/plus/check-code") return plusCheckCode(body);
  if (route === "/member/book") return memberBook(body, request.pass);
  if (route === "/prebook/start") return prebookStart(body);
  if (route === "/prebook/check-code") return prebookCheckCode(body);
  if (route.startsWith("/bookings/")) return bookingStatus(decodeURIComponent(route.slice("/bookings/".length)));
  return { status: 404, answer: { error: "not_found" } };
}
