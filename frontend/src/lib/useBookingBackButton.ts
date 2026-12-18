/*
  "Back" on the booking page (the user's choice 16A, 12 Dec): both the phone's back button and the
  top-left arrow go ONE screen back inside the booking (Plus code → offer cards → number screen;
  member screen → number screen). Only from the number screen, or while waiting, do they leave the
  booking for the doctor pop-up (as before).
  Same trick as the map and pop-ups (useOverlay.ts): while the patient is on a screen after the number,
  the web address gets one extra "&step=next" entry, so the phone's back button removes that entry
  instead of leaving the page, and we move one screen back.
*/
import { useEffect, useEffectEvent, useRef } from "react";

const PARAM = "step";
const VALUE = "next";

// Checks if the web address has the extra booking entry
function addressHasMarker(): boolean {
  return new URL(window.location.href).searchParams.get(PARAM) === VALUE;
}

// `inside`: true on a screen that has an earlier booking screen (offer cards, Plus code, member screen).
// `step`: the current screen's name (so the extra entry is added again after each step back).
// `oneScreenBack`: moves one screen back, or leaves the booking when there's no earlier screen.
// Gives `pressBack` for the top-left arrow (does exactly what the phone's back button does), and
// `prepareToLeave` for leaving the whole booking (e.g. "Pick another day"): it stops the stepping back
// and says how many extra history entries to skip (our extra entry, if it's there).
export function useBookingBackButton(inside: boolean, step: string, oneScreenBack: () => void) {
  const goBack = useEffectEvent(oneScreenBack);
  const markedRef = useRef(false); // true once our extra entry is in the browser's history
  const leavingRef = useRef(false); // true while leaving the booking page (back steps are then ignored)

  // Adds the extra entry on a screen after the number; removes it when going on to "waiting" or the serial
  useEffect(() => {
    if (inside && !addressHasMarker()) {
      const url = new URL(window.location.href);
      url.searchParams.set(PARAM, VALUE);
      window.history.pushState(null, "", url);
    } else if (!inside && addressHasMarker()) {
      if (markedRef.current) {
        window.history.back(); // our own entry: step off it (the listener below is already removed)
      } else {
        const url = new URL(window.location.href); // opened straight from such an address: just tidy it
        url.searchParams.delete(PARAM);
        window.history.replaceState(null, "", url);
      }
    }
    markedRef.current = inside;
  }, [inside, step]);

  // While on a screen after the number, the phone's back button removes the extra entry: go one screen back
  useEffect(() => {
    if (!inside) return;
    function handleBack() {
      if (!leavingRef.current && !addressHasMarker()) goBack();
    }
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, [inside]);

  // The top-left arrow: the same as the phone's back button
  function pressBack() {
    if (inside && addressHasMarker()) window.history.back();
    else oneScreenBack();
  }

  // Leaving the whole booking: ignore the back steps from now on; 1 if our extra entry must be skipped too
  function prepareToLeave(): number {
    leavingRef.current = true;
    return inside && addressHasMarker() ? 1 : 0;
  }

  return { pressBack, prepareToLeave };
}
