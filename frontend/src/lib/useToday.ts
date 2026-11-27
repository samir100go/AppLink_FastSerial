/*
  Gives screens today's date, read from the patient's own phone.
  While the page is being prepared on the server there is no "today" yet,
  so for a split second the answer is null and screens show grey placeholders.
*/
import { useMemo, useSyncExternalStore } from "react";

// Nothing to listen for: "today" only changes at midnight, and reopening the page picks that up
function subscribe() {
  return () => {};
}

// Reads today's date on the phone as text like "2026-11-24", so it stays the same all day
function readTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

// On the server there is no "today" yet
function readServerKey() {
  return null;
}

// Gives today's date (from the patient's phone), or null for a split second while loading
export function useToday(): Date | null {
  const key = useSyncExternalStore(subscribe, readTodayKey, readServerKey);
  return useMemo(() => {
    if (!key) return null;
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
  }, [key]);
}
