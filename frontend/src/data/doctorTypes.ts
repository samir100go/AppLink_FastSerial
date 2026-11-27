/*
  What a doctor looks like in our data (every field a doctor has), what a review
  looks like, plus the "What brings you in?" reasons for each type of doctor.
  The doctors and reviews themselves live in the database (see lib/doctorData.ts).
*/

// The types of doctors the app knows (same as the database's doctor_types table)
export const DOCTOR_TYPES = ["heart", "skin", "kidney"] as const;
export type DoctorType = (typeof DOCTOR_TYPES)[number];

// The reasons a patient can pick under "What brings you in?", for each type of doctor
// (same ids as the database's care_reasons table; the words shown on screen are in words.ts)
export const CARE_IDS_BY_TYPE = {
  heart: ["checkup", "bp", "palpitations", "cholesterol", "afterHeartAttack", "heartFailure"],
  skin: ["acne", "itchyRash", "fungalInfection", "hairLoss", "pigmentation"],
  kidney: ["kidneyCheck", "ckd", "dialysis", "kidneyStones", "swelling"],
} as const;

// Every reason of every doctor type, in one list
export const CARE_IDS = [...CARE_IDS_BY_TYPE.heart, ...CARE_IDS_BY_TYPE.skin, ...CARE_IDS_BY_TYPE.kidney] as const;
export type CareId = (typeof CARE_IDS)[number];

// One patient review
export type Review = {
  id: string; // e.g. "nusrat-jahan-1"
  doctorId: string; // which doctor the review is about
  date: string; // year-month-day, e.g. "2026-11-21"
  stars: 1 | 2 | 3 | 4 | 5;
  reason: CareId | null; // the problem the patient came with ("What brings you in?"), or null if not mentioned
  author: string;
  text: string;
};

// A summary of a doctor's reviews: the star bars and the "AI Insight" points
export type ReviewSummary = {
  starCounts: [number, number, number, number, number]; // number of 5, 4, 3, 2 and 1-star reviews
  insights: { good: boolean; text: string }[]; // good = a plus point (+), otherwise a downside (−)
};

// A doctor's own details (what the old sample file doctors.ts held)
export type DoctorDetails = {
  id: string;
  name: string;
  gender: "female" | "male";
  degrees: string;
  specialty: string;
  rating: number;
  reviewCount: number;
  fee: number; // in Taka
  distanceKm: number; // from the patient's sample location in Mohakhali
  area: string; // short area name shown on the card
  address: string; // full address shown in the pop-up
  notes: string;
  badge?: "topRated" | "rising";
  chamber: { start: number; end: number }; // 24-hour clock: 17 = 5 PM
  offDays: number[]; // weekdays the chamber is closed: 0 = Sunday ... 5 = Friday
  serialsLeft: number[]; // free serials for today, tomorrow, and so on (14 days). 0 = full
};

// A place on the map: latitude = how far north, longitude = how far east
export type MapPosition = { lat: number; lng: number };

// A doctor as the screens use it: their details, their type, their reviews (newest first),
// the review summary, and their place on the map (null = no pin)
export type Doctor = DoctorDetails & {
  doctorType: DoctorType;
  reviews: Review[];
  summary: ReviewSummary;
  position: MapPosition | null;
};
