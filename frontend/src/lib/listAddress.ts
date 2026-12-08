/*
  The doctor list's web address, e.g. /doctors?type=kidney&care=swelling&date=tomorrow&time=after5pm
  It carries the kind of doctor, the "What brings you in?" reason and the filters, so the Home page's
  search (or a "browse" link) opens the list exactly as chosen, and a reload keeps it that way.
*/
import { CARE_IDS_BY_TYPE, DOCTOR_TYPES, type CareId, type DoctorType } from "@/data/doctorTypes";
import { NO_FILTERS, cleanFilters, pickAllowed, type Filters } from "@/lib/filters";

// Everything the doctor list needs to know to open as chosen
export type ListChoices = {
  doctorType: DoctorType;
  careId: CareId | null; // null = the first reason of that kind of doctor
  filters: Filters;
};

// Checks a reason: only kept if it belongs to this kind of doctor (e.g. "swelling" only for kidney doctors)
export function careIdFor(doctorType: DoctorType, value: unknown): CareId | null {
  return pickAllowed(value, CARE_IDS_BY_TYPE[doctorType]);
}

// Builds the list's web address from the choices
export function listAddress({ doctorType, careId, filters }: ListChoices): string {
  const params = new URLSearchParams({ type: doctorType });
  if (careId) params.set("care", careId);
  if (filters.date) params.set("date", filters.date);
  if (filters.time) params.set("time", filters.time);
  if (filters.distance) params.set("distance", filters.distance);
  if (filters.fee) params.set("fee", filters.fee);
  if (filters.femaleOnly) params.set("female", "1");
  return `/doctors?${params}`;
}

// The plain list of one kind of doctor, with no filters (the Home page's "browse" links use it)
export function browseAddress(doctorType: DoctorType): string {
  return listAddress({ doctorType, careId: null, filters: NO_FILTERS });
}

// The default doctor list (heart doctors, no filters), for when FastSerial AI hasn't picked a kind of doctor yet
export const DEFAULT_LIST = "/doctors?type=heart";

// The chat page's address. From the doctor list it carries what the list shows right now
// (e.g. /chat?type=kidney&female=1), so FastSerial AI knows the patient's current filters
export function chatAddress(choices: ListChoices | null): string {
  return choices ? listAddress(choices).replace("/doctors?", "/chat?") : "/chat";
}

// Reads the list's choices from the chat page's address, or null if the chat was opened from Home
export function readChatAddress(params: URLSearchParams): ListChoices | null {
  return params.has("type") ? readListAddress(params) : null;
}

// Reads the choices back from the web address; anything unknown is ignored (no kind of doctor = heart)
export function readListAddress(params: URLSearchParams): ListChoices {
  const doctorType = pickAllowed(params.get("type"), DOCTOR_TYPES) ?? "heart";
  return {
    doctorType,
    careId: careIdFor(doctorType, params.get("care")),
    filters: cleanFilters({
      date: params.get("date"),
      time: params.get("time"),
      distance: params.get("distance"),
      fee: params.get("fee"),
      femaleOnly: params.get("female") === "1",
    }),
  };
}
