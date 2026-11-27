/*
  The filter rules: which doctors to keep when the patient picks
  a date, a time, a distance, a fee range, or "Female doctor only".
*/
import type { Doctor } from "@/data/doctorTypes";
import { getDayStatus, getNextDays } from "@/lib/days";

// Date choices, and which days (0 = today) each one covers
export const DATE_OPTIONS = {
  today: [0],
  tomorrow: [1],
  thisWeek: [0, 1, 2, 3, 4, 5, 6],
} as const;
export type DateOption = keyof typeof DATE_OPTIONS;

// Time choices, as an hour on the 24-hour clock (17 = 5 PM)
export const TIME_OPTIONS = {
  after10am: 10,
  after1pm: 13,
  after3pm: 15,
  after5pm: 17,
  after7pm: 19,
} as const;
export type TimeOption = keyof typeof TIME_OPTIONS;

// Distance choices, in km
export const DISTANCE_OPTIONS = {
  within1km: 1,
  within3km: 3,
  within5km: 5,
  within10km: 10,
} as const;
export type DistanceOption = keyof typeof DISTANCE_OPTIONS;

// Fee choices: the highest fee to show, in Taka
export const FEE_OPTIONS = {
  upTo800: 800,
  upTo1000: 1000,
  upTo1500: 1500,
} as const;
export type FeeOption = keyof typeof FEE_OPTIONS;

export type Filters = {
  date: DateOption | null;
  time: TimeOption | null;
  distance: DistanceOption | null;
  fee: FeeOption | null;
  femaleOnly: boolean;
};

export const NO_FILTERS: Filters = {
  date: null,
  time: null,
  distance: null,
  fee: null,
  femaleOnly: false,
};

// Checks if a doctor has at least one free serial on any of the chosen days
function hasSerialOnDays(doctor: Doctor, offsets: readonly number[], today: Date): boolean {
  const days = getNextDays(today, 7);
  return offsets.some((offset) => getDayStatus(doctor, days[offset]).kind === "open");
}

// Keeps only the doctors that match every filter the patient has picked
export function filterDoctors(doctors: Doctor[], filters: Filters, today: Date | null): Doctor[] {
  return doctors.filter((doctor) => {
    // Date: needs a free serial on one of those days (skipped for the split second before we know "today")
    if (filters.date && today && !hasSerialOnDays(doctor, DATE_OPTIONS[filters.date], today)) {
      return false;
    }
    // Time: the chamber must stay open for at least an hour after the chosen time
    if (filters.time && doctor.chamber.end < TIME_OPTIONS[filters.time] + 1) return false;
    if (filters.distance && doctor.distanceKm > DISTANCE_OPTIONS[filters.distance]) return false;
    if (filters.fee && doctor.fee > FEE_OPTIONS[filters.fee]) return false;
    if (filters.femaleOnly && doctor.gender !== "female") return false;
    return true;
  });
}

// Counts how many of the "More filters" are switched on (shown as a small number on the button)
export function countMoreFilters(filters: Filters): number {
  return (filters.fee ? 1 : 0) + (filters.femaleOnly ? 1 : 0);
}
