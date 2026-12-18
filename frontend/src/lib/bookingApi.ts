/*
  Talks to our booking server (built by the Backend window), which talks to Applink.
  Two-offer booking (9 Dec): asks which offers the patient can choose (`getOffers`), starts
  FastSerial Plus (sign-in code, then the code starts Plus and books), books a Plus member's
  next serial, books pre-book only (no sign-in; a one-time booking pass), and asks whether a
  booking is confirmed yet. Real Applink takes the money in one step (when the Plus code is typed,
  or at the member's "Book" / pre-book only's "Pay" tap).
  Every problem comes back as a short code (e.g. "wrong_code"), turned into words on screen.
*/
import { pretendAnswer, pretendModeOn } from "@/lib/pretendBookingServer";

// Every problem code the screens know how to explain (see words.booking.errors)
const KNOWN_PROBLEMS = [
  "not_banglalink",
  "number_not_allowed",
  "bad_number",
  "too_many_tries",
  "applink_down",
  "wrong_code",
  "code_expired",
  "day_full",
  "day_closed",
  "bad_day",
  "not_enough_balance",
  "payment_failed",
  "no_connection",
  "unknown",
  "signed_out",
  "subscription_failed", // Plus didn't start (two-offer booking)
  "not_member", // a member booking, but Plus has ended
  "offer_off", // pre-book only is switched off
] as const;
export type ProblemCode = (typeof KNOWN_PROBLEMS)[number];

// A problem from the booking server (or reaching it), with its short code
export class BookingProblem extends Error {
  constructor(public code: ProblemCode) {
    super(code);
  }
}

// Turns any code from the server into one we know, or "unknown"
function toProblemCode(value: unknown): ProblemCode {
  return KNOWN_PROBLEMS.find((code) => code === value) ?? "unknown";
}

// Checks if an address is on a private network (home Wi-Fi or a phone hotspot): 10.x.x.x, 172.16–31.x.x or 192.168.x.x
function isPrivateNetworkAddress(host: string): boolean {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [first, second] = parts;
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

// The booking server's address (set in frontend/.env.local: live = the Azure server, on the Mac = localhost:3001).
// Practice demo over Wi-Fi or a phone hotspot: when the Mac's practice site is opened on a phone
// (e.g. http://172.20.10.2:3000), "localhost" would mean the phone itself, so the Mac's own network
// address is used instead, on the same port (the Backend window's `npm run start:hotspot` listens there).
function serverAddress(): string {
  const configured = (process.env.NEXT_PUBLIC_BOOKING_API_URL ?? "http://localhost:3001").replace(/\/$/, "");
  if (typeof window === "undefined") return configured; // only the browser knows which address the page came from
  const configuredUrl = new URL(configured);
  const pointsAtThisComputer = configuredUrl.hostname === "localhost" || configuredUrl.hostname === "127.0.0.1";
  const { protocol, hostname } = window.location;
  if (pointsAtThisComputer && isPrivateNetworkAddress(hostname)) {
    return `${protocol}//${hostname}:${configuredUrl.port || "3001"}`;
  }
  return configured;
}

// Turns the server's answer into the result, or throws a BookingProblem for a problem answer
function readAnswer<T>(status: number, answer: { error?: string }): T {
  // Problems always come with an error status (4xx/5xx). A normal answer can still mention an "error"
  // (e.g. a failed booking says why it failed), so that alone doesn't count as a problem.
  if (status >= 400) {
    // Trust the server's own problem code first; a "not allowed" answer without one means the pass is no longer valid
    if (answer.error) throw new BookingProblem(toProblemCode(answer.error));
    throw new BookingProblem(status === 401 ? "signed_out" : "unknown");
  }
  return answer as T;
}

// Sends one request to the booking server and gives back its answer; throws a BookingProblem if anything goes wrong.
// TEMPORARY: on the user's Mac with the pretend setting on, the pretend server in the browser answers instead.
async function ask<T>(path: string, options: { body?: object; pass?: string } = {}): Promise<T> {
  if (pretendModeOn()) {
    const pretend = await pretendAnswer(path, options);
    return readAnswer<T>(pretend.status, pretend.answer);
  }

  const headers: Record<string, string> = {};
  if (options.body) headers["Content-Type"] = "application/json";
  if (options.pass) headers.Authorization = `Bearer ${options.pass}`;

  let response: Response;
  try {
    response = await fetch(`${serverAddress()}${path}`, {
      method: options.body ? "POST" : "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new BookingProblem("no_connection");
  }

  const answer = (await response.json().catch(() => ({}))) as { error?: string };
  return readAnswer<T>(response.status, answer);
}

// The offers a patient can choose from (two-offer booking). Every amount is decided by the server.
export type OfferId = "plus" | "prebook" | "member";

export type Offer = {
  id: OfferId;
  priceBeforeTax: number; // e.g. 70 (for "৳70 + tax")
  shownPrice: number; // whole taka on the cards and buttons, e.g. 97
  exactPrice: number; // what Applink takes, e.g. 97.3 (last button only)
  discount: number; // e.g. 100 (the "SAVE ৳100" badge)
  payAtChamber: number; // e.g. 1303 (never worked out on the phone)
  sms: boolean;
  days?: number; // Plus only: how long it really lasts (1 while testing, 30 at launch)
  testingCharge: { amount: number; per: "day" | "booking" } | null; // today's real charge, for the "For testing: …" bracket
};

export type OffersAnswer = {
  fee: number;
  member: { plusUntil: string; phoneEnding: string } | null;
  offers: Offer[];
};

const OFFER_IDS: OfferId[] = ["plus", "prebook", "member"];

// True for a number the screens can show as an amount (0 or more)
function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

// Checks one offer from the server; gives null for anything strange, so it can't break the screen
function toOffer(raw: unknown): Offer | null {
  if (!raw || typeof raw !== "object") return null;
  const offer = raw as Record<string, unknown>;
  const id = OFFER_IDS.find((known) => known === offer.id);
  const amounts = [offer.priceBeforeTax, offer.shownPrice, offer.exactPrice, offer.discount, offer.payAtChamber];
  if (!id || !amounts.every(isAmount)) return null;
  const charge = offer.testingCharge as Record<string, unknown> | null | undefined;
  const per: "day" | "booking" | null = charge?.per === "day" ? "day" : charge?.per === "booking" ? "booking" : null;
  const testingCharge = charge && isAmount(charge.amount) && per ? { amount: charge.amount, per } : null;
  return {
    id,
    priceBeforeTax: offer.priceBeforeTax as number,
    shownPrice: offer.shownPrice as number,
    exactPrice: offer.exactPrice as number,
    discount: offer.discount as number,
    payAtChamber: offer.payAtChamber as number,
    sms: offer.sms === true,
    days: isAmount(offer.days) ? offer.days : undefined,
    testingCharge,
  };
}

// Checks the whole offers answer; a strange one counts as "something went wrong"
function toOffersAnswer(raw: { fee?: unknown; member?: unknown; offers?: unknown }): OffersAnswer {
  const offers = Array.isArray(raw.offers) ? raw.offers.map(toOffer).filter((offer): offer is Offer => offer !== null) : [];
  if (offers.length === 0) throw new BookingProblem("unknown");
  const member = raw.member as Record<string, unknown> | null | undefined;
  return {
    fee: isAmount(raw.fee) ? raw.fee : 0,
    member:
      member && typeof member.plusUntil === "string"
        ? { plusUntil: member.plusUntil, phoneEnding: typeof member.phoneEnding === "string" ? member.phoneEnding : "" }
        : null,
    offers,
  };
}

// Asks which offers this patient can choose for a doctor on a day. With the saved sign-in pass, a
// FastSerial Plus member gets only the "member" offer; without it, Plus and (when switched on) pre-book only.
export async function getOffers(doctorId: string, date: string, pass: string | null) {
  const query = `doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`;
  const raw = await ask<{ fee?: unknown; member?: unknown; offers?: unknown }>(`/api/booking/offers?${query}`, {
    pass: pass ?? undefined,
  });
  return toOffersAnswer(raw);
}

// FastSerial Plus, step A: texts a sign-in code to this number and holds the spot for 5 minutes (no money moves).
// `shownText` is the exact wording of the code screen the patient sees next (their agreement record, max 500 letters)
export function sendPlusCode(phone: string, doctorId: string, date: string, shownText: string) {
  return ask<{ signInId: string; holdMinutes?: number }>("/api/booking/plus/send-code", {
    body: { phone, doctorId, date, shownText },
  });
}

// The answer to a Plus code: either Plus is starting (wait for the booking), or this number already has Plus
export type PlusCodeAnswer = {
  pass: string;
  phoneEnding?: string;
  bookingId?: string;
  status?: "waiting";
  alreadyMember?: boolean;
  plusUntil?: string;
};

// FastSerial Plus, step B: typing the code starts Plus (real Applink takes the money then) and books the serial.
// Gives the sign-in pass to remember either way.
export async function checkPlusCode(signInId: string, code: string): Promise<PlusCodeAnswer> {
  const answer = await ask<PlusCodeAnswer>("/api/booking/plus/check-code", { body: { signInId, code } });
  if (typeof answer.pass !== "string" || (!answer.alreadyMember && typeof answer.bookingId !== "string")) {
    throw new BookingProblem("unknown");
  }
  return answer;
}

// A Plus member's next serial: the money is taken at this tap (real Applink). "not_member" = Plus has ended.
export function bookAsMember(pass: string, doctorId: string, date: string, shownText: string) {
  return ask<{ bookingId: string; status?: "waiting" }>("/api/booking/member/book", {
    body: { doctorId, date, shownText },
    pass,
  });
}

// Pre-book only, step A (no sign-in): real Applink takes the money at this call. Gives a one-time
// `bookingPass` for asking about this booking. `needsCode` true only on the practice server (a payment code).
// "offer_off" = pre-book only is switched off on the server.
export async function startPrebook(phone: string, doctorId: string, date: string, shownText: string) {
  const answer = await ask<{ bookingId?: string; bookingPass?: string; needsCode?: boolean }>("/api/booking/prebook/start", {
    body: { phone, doctorId, date, shownText },
  });
  if (typeof answer.bookingId !== "string" || typeof answer.bookingPass !== "string") throw new BookingProblem("unknown");
  return { bookingId: answer.bookingId, bookingPass: answer.bookingPass, needsCode: answer.needsCode === true };
}

// Pre-book only, step B (only when the server asked for a code): checks the payment code with the booking pass
export function checkPrebookCode(bookingPass: string, bookingId: string, code: string) {
  return ask<{ status: "waiting" | "confirmed"; serialNumber?: number }>("/api/booking/prebook/check-code", {
    body: { bookingId, code },
    pass: bookingPass,
  });
}

// Asks whether a waiting booking is confirmed yet (with the sign-in pass, or a pre-book only booking pass)
export function getBookingStatus(pass: string, bookingId: string) {
  return ask<{
    status: "waiting" | "confirmed" | "failed";
    serialNumber?: number;
    error?: string;
    offer?: OfferId | "basic";
    payAtChamber?: number;
    sms?: boolean;
  }>(`/api/booking/bookings/${encodeURIComponent(bookingId)}`, { pass });
}

// Turns the "error" on a failed booking into one of our problem codes
export function failedBookingProblem(error: string | undefined): ProblemCode {
  const code = toProblemCode(error);
  return code === "unknown" ? "payment_failed" : code;
}
