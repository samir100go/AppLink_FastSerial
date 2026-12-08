/*
  Remembers whether the patient reached the current page by tapping a link inside the app
  (so a back arrow can simply go back), or opened it straight from a shared link or a
  refresh (where "back" would leave the app, so the back arrow goes to the doctor list instead).
  Also remembers when a booking has just finished, so the doctor list can tidy up.
*/
import { useSyncExternalStore } from "react";

let movedInsideApp = false;

// Notes that the patient tapped a link that moves to another page inside the app
export function noteInAppMove() {
  movedInsideApp = true;
}

// Checks if the patient got to this page by tapping a link inside the app
export function cameFromInsideApp(): boolean {
  return movedInsideApp;
}

// When Home opens the chat (FastSerial AI needs more information), it first opens the default doctor
// list and asks it to open the chat on top, so going back from the chat (arrow or phone button) lands on a list
let chatOverList = false;

// Notes that the doctor list about to open should open the chat on top of itself straight away
export function noteChatOverList() {
  chatOverList = true;
}

// Checks (once) whether the doctor list should open the chat on top of itself; the note is then forgotten
export function takeChatOverList(): boolean {
  const waiting = chatOverList;
  chatOverList = false;
  return waiting;
}

// How many bookings have finished since the app opened (goes up by one each time "Done" is pressed)
let finishedBookings = 0;
const finishedListeners = new Set<() => void>();

// Notes that the patient just finished a booking (pressed "Done"), so the doctor list can tidy up
export function noteBookingFinished() {
  finishedBookings += 1;
  finishedListeners.forEach((listener) => listener());
}

// Lets a screen hear about finished bookings (gives back a function that stops listening)
function listenForFinishedBookings(listener: () => void) {
  finishedListeners.add(listener);
  return () => {
    finishedListeners.delete(listener);
  };
}

// Gives the number of finished bookings, and redraws the screen whenever it goes up
export function useFinishedBookings(): number {
  return useSyncExternalStore(
    listenForFinishedBookings,
    () => finishedBookings,
    () => 0,
  );
}
