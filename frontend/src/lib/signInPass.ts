/*
  Remembers the patient's sign-in "pass" on their phone (in the browser's storage), and the
  number it belongs to. The booking always asks for the number; the same number as last time
  goes straight on (no new sign-in code), a different number gets a sign-in code.
  The booking server gives the pass after the sign-in code is right.
*/

const STORAGE_NAME = "fastserial-pass";
const PHONE_STORAGE_NAME = "fastserial-phone";

// Gives the saved pass, or null if this phone hasn't signed in yet
export function getSavedPass(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_NAME);
  } catch {
    return null; // storage switched off (e.g. some private browsing modes)
  }
}

// Gives the number this phone signed in with (e.g. "01912345678"), or null if there's no saved sign-in
export function getSavedPhone(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_NAME) ? window.localStorage.getItem(PHONE_STORAGE_NAME) : null;
  } catch {
    return null;
  }
}

// Saves the pass and its number after a successful sign-in
export function savePass(pass: string, phone: string | undefined) {
  try {
    window.localStorage.setItem(STORAGE_NAME, pass);
    if (phone) window.localStorage.setItem(PHONE_STORAGE_NAME, phone);
    else window.localStorage.removeItem(PHONE_STORAGE_NAME);
  } catch {
    // storage switched off: the patient will simply sign in again next time
  }
}

// Forgets the pass and its number (e.g. when the server says the pass is no longer valid)
export function forgetPass() {
  try {
    window.localStorage.removeItem(STORAGE_NAME);
    window.localStorage.removeItem(PHONE_STORAGE_NAME);
  } catch {
    // nothing to forget
  }
}
