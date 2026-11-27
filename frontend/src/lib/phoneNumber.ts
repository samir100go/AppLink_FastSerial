/*
  Phone number helpers for booking: tidy up what the patient typed,
  and hide the middle of a number when showing it on screen.
*/

// Tidies a typed number into 11 digits like "01912345678"
// (accepts spaces, dashes and a +880 / 880 country code); gives null if it isn't a Bangladeshi mobile number
export function tidyPhoneNumber(typed: string): string | null {
  let digits = typed.replace(/\D/g, "");
  if (digits.startsWith("880")) digits = digits.slice(2);
  return /^01\d{9}$/.test(digits) ? digits : null;
}

// Hides the middle of a number, e.g. "01912345678" → "019•••••678"
export function maskPhoneNumber(phone: string): string {
  return `${phone.slice(0, 3)}•••••${phone.slice(-3)}`;
}
