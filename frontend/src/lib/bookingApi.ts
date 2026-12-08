/*
  Talks to our booking server (built by the Backend window), which talks to Applink:
  sending and checking the sign-in code, starting the ৳2 payment (real Applink takes the
  money at that moment), checking a payment code (only if the server ever asks for one),
  and asking whether a booking is confirmed yet.
  Every problem comes back as a short code (e.g. "wrong_code"), turned into words on screen.
*/

// The booking fee, in Taka (paid from the Banglalink balance; counts towards the doctor's fee)
export const BOOKING_FEE = 2;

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

// Sends one request to the booking server and gives back its answer; throws a BookingProblem if anything goes wrong
async function ask<T>(path: string, options: { body?: object; pass?: string } = {}): Promise<T> {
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
  // Problems always come with an error status (4xx/5xx). A normal answer can still mention an "error"
  // (e.g. a failed booking says why it failed), so that alone doesn't count as a problem.
  if (!response.ok) {
    // Trust the server's own problem code first; a "not allowed" answer without one means the pass is no longer valid
    if (answer.error) throw new BookingProblem(toProblemCode(answer.error));
    throw new BookingProblem(response.status === 401 ? "signed_out" : "unknown");
  }
  return answer as T;
}

// Step 1: asks the server to text a sign-in code to this number. `shownText` is the exact wording of the
// number screen, which the server saves as the patient's agreement record (at most 500 letters)
export function sendSignInCode(phone: string, shownText: string) {
  return ask<{ signInId: string }>("/api/booking/sign-in/send-code", { body: { phone, shownText } });
}

// Step 2: checks the sign-in code; gives the pass to remember
export function checkSignInCode(signInId: string, code: string) {
  return ask<{ pass: string; phoneEnding: string }>("/api/booking/sign-in/check-code", { body: { signInId, code } });
}

// Step 3: starts the ৳2 payment for a doctor on a day. With real Applink (and the practice server) the money
// is taken right now and `needsCode` is false: then we only wait for Banglalink's confirmation.
// `needsCode` true (or missing, from an older server) means Applink texts a payment code first.
export function startPayment(pass: string, doctorId: string, date: string) {
  return ask<{ bookingId: string; amount: number; needsCode?: boolean; status?: "waiting" }>("/api/booking/pay/start", {
    body: { doctorId, date },
    pass,
  });
}

// Step 4 (only when the server asked for a code): checks the payment code; the booking is either confirmed already or waiting for Banglalink
export function checkPaymentCode(pass: string, bookingId: string, code: string) {
  return ask<{ status: "waiting" | "confirmed"; serialNumber?: number }>("/api/booking/pay/check-code", {
    body: { bookingId, code },
    pass,
  });
}

// Step 5: asks whether a waiting booking is confirmed yet
export function getBookingStatus(pass: string, bookingId: string) {
  return ask<{ status: "waiting" | "confirmed" | "failed"; serialNumber?: number; error?: string }>(
    `/api/booking/bookings/${encodeURIComponent(bookingId)}`,
    { pass },
  );
}

// Turns the "error" on a failed booking into one of our problem codes
export function failedBookingProblem(error: string | undefined): ProblemCode {
  const code = toProblemCode(error);
  return code === "unknown" ? "payment_failed" : code;
}
