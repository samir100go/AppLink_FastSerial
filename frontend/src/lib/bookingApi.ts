/*
  Talks to our booking server (built by the Backend window), which talks to Applink:
  sending and checking the sign-in code, starting the ৳2 payment, checking the
  payment code, and asking whether a booking is confirmed yet.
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

// The booking server's address (set in frontend/.env.local)
function serverAddress(): string {
  return (process.env.NEXT_PUBLIC_BOOKING_API_URL ?? "http://localhost:3001").replace(/\/$/, "");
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

// Step 1: asks the server to text a sign-in code to this number
export function sendSignInCode(phone: string) {
  return ask<{ signInId: string }>("/api/booking/sign-in/send-code", { body: { phone } });
}

// Step 2: checks the sign-in code; gives the pass to remember
export function checkSignInCode(signInId: string, code: string) {
  return ask<{ pass: string; phoneEnding: string }>("/api/booking/sign-in/check-code", { body: { signInId, code } });
}

// Step 3: starts the ৳2 payment for a doctor on a day (Applink then texts a payment code)
export function startPayment(pass: string, doctorId: string, date: string) {
  return ask<{ bookingId: string; amount: number }>("/api/booking/pay/start", { body: { doctorId, date }, pass });
}

// Step 4: checks the payment code; the booking is either confirmed already or waiting for Banglalink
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
