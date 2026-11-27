/*
  Remembers the patient's sign-in "pass" on their phone (in the browser's storage),
  so they only type their number and a sign-in code the first time.
  The booking server gives the pass after the sign-in code is right.
*/

const STORAGE_NAME = "fastserial-pass";

// Gives the saved pass, or null if this phone hasn't signed in yet
export function getSavedPass(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_NAME);
  } catch {
    return null; // storage switched off (e.g. some private browsing modes)
  }
}

// Saves the pass after a successful sign-in
export function savePass(pass: string) {
  try {
    window.localStorage.setItem(STORAGE_NAME, pass);
  } catch {
    // storage switched off: the patient will simply sign in again next time
  }
}

// Forgets the pass (e.g. when the server says it's no longer valid)
export function forgetPass() {
  try {
    window.localStorage.removeItem(STORAGE_NAME);
  } catch {
    // nothing to forget
  }
}
