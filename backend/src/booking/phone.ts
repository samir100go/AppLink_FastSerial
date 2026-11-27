// Phone number helpers for bookings: tidy up what the patient typed, check it's Banglalink,
// and hide most of a number for logs and the admin panel.

// Banglalink number beginnings. Applink only reaches Banglalink numbers.
const BANGLALINK_PREFIXES = ["019", "014"];

// Turns what the patient typed (01912345678, +880 1912-345678, 8801912345678 ...) into 01912345678,
// or gives null if it isn't a Bangladeshi mobile number.
export function toLocalNumber(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  let digits = typed.replace(/[\s()+-]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("880")) digits = `0${digits.slice(3)}`;
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

// True for Banglalink numbers (019..., 014...).
export function isBanglalink(localNumber: string): boolean {
  return BANGLALINK_PREFIXES.some((prefix) => localNumber.startsWith(prefix));
}

// Hides the middle of a number: 01912345678 → 019•••••678.
export function hideNumber(localNumber: string): string {
  if (localNumber.length < 7) return "•••";
  return `${localNumber.slice(0, 3)}${"•".repeat(localNumber.length - 6)}${localNumber.slice(-3)}`;
}
