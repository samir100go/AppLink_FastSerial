/*
  Shared behaviour for things that open on top of the doctor list
  (slide-up panels, the map): the phone's back button closes them,
  and the list behind can't scroll while they're open.
*/
import { useEffect, useEffectEvent, useRef } from "react";

// Checks if the web address currently says this overlay is open (e.g. "?sheet=doctor" or "?view=map")
function addressSaysOpen(param: string, value: string) {
  return new URL(window.location.href).searchParams.get(param) === value;
}

// Back-button trick: while open, the web address gets an extra step (e.g. "?sheet=doctor"),
// so pressing back closes the overlay instead of leaving the page.
// - Opening adds the step. Closing by swipe, tap or × removes it again.
// - Leaving for another page (like a doctor's reviews) is not "closing", so the step stays
//   and the back button brings the patient back to the open overlay.
export function useBackButtonClose(param: string, value: string, open: boolean, onClose: () => void) {
  const closeFromBackButton = useEffectEvent(onClose);
  const wasOpenRef = useRef(false);

  // Adds the step when opening, removes it when closed by the patient
  useEffect(() => {
    if (open && !addressSaysOpen(param, value)) {
      const url = new URL(window.location.href);
      url.searchParams.set(param, value);
      window.history.pushState(null, "", url);
    } else if (!open && wasOpenRef.current && addressSaysOpen(param, value)) {
      window.history.back();
    }
    wasOpenRef.current = open;
  }, [open, param, value]);

  // While open, pressing back closes the overlay
  useEffect(() => {
    if (!open) return;
    // Called when the back button is pressed
    function handleBack() {
      if (!addressSaysOpen(param, value)) closeFromBackButton();
    }
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, [open, param, value]);
}

// How many things are open on top of the list right now (e.g. the map AND a doctor pop-up = 2)
let openOverlays = 0;

// Locks the page while anything is open, unlocks it when nothing is
function updatePageLock() {
  document.body.style.overflow = openOverlays > 0 ? "hidden" : "";
}

// Stops the list behind from scrolling while something is open on top of it.
// Uses one shared count, so it unlocks correctly whatever order things close in
// (e.g. when the map and a pop-up are both open and the patient moves to a reviews page).
export function useLockPageScroll(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openOverlays += 1;
    updatePageLock();
    return () => {
      openOverlays -= 1;
      updatePageLock();
    };
  }, [open]);
}
