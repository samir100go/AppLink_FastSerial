/*
  Tells a screen whether it's running on the patient's phone yet.
  While a page is first prepared on the server there's no phone storage (saved sign-in,
  booking progress), so screens that need it show "Loading…" for that split second.
*/
import { useSyncExternalStore } from "react";

// Nothing to listen for: once on the phone, it stays on the phone
function subscribe() {
  return () => {};
}

// Gives true on the patient's phone, false while the page is being prepared on the server
export function useInBrowser(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
