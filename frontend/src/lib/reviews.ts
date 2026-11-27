/*
  Helpers for patient reviews: a doctor's reviews newest first, the quote for a
  doctor card, which reasons a doctor has reviews about, and nice date labels.
  The reviews come with each doctor from the database (see lib/doctorData.ts).
*/
import { CARE_IDS, type CareId, type Doctor, type Review, type ReviewSummary } from "@/data/doctorTypes";
import { words } from "@/data/words";

// Gives all of a doctor's reviews, newest first
export function getDoctorReviews(doctor: Doctor): Review[] {
  return [...doctor.reviews].sort((a, b) => b.date.localeCompare(a.date));
}

// Picks the quote for a doctor card: the newest review about the chosen reason,
// or the newest review of all if none is about that reason
export function getQuote(doctor: Doctor, careId: CareId): { review: Review; matchesReason: boolean } | null {
  const reviews = getDoctorReviews(doctor);
  const matching = reviews.find((review) => review.reason === careId);
  if (matching) return { review: matching, matchesReason: true };
  return reviews[0] ? { review: reviews[0], matchesReason: false } : null;
}

// Picks the reviews for the doctor pop-up: all reviews about the chosen reason (newest first,
// up to `limit`), or just the newest review of all if none is about that reason
export function getPopupReviews(doctor: Doctor, careId: CareId, limit: number): { reviews: Review[]; matchesReason: boolean } {
  const reviews = getDoctorReviews(doctor);
  const matching = reviews.filter((review) => review.reason === careId);
  if (matching.length > 0) return { reviews: matching.slice(0, limit), matchesReason: true };
  return { reviews: reviews.slice(0, 1), matchesReason: false };
}

// Checks if a doctor has at least one review about a reason
export function hasReviewsAbout(doctor: Doctor, careId: CareId): boolean {
  return doctor.reviews.some((review) => review.reason === careId);
}

// Gives a doctor's star counts and AI Insight points
export function getReviewSummary(doctor: Doctor): ReviewSummary {
  return doctor.summary;
}

// Turns a review date like "2026-11-21" into "Nov 2026"
export function formatReviewDate(date: string): string {
  const [year, month] = date.split("-").map(Number);
  return `${words.days.months[month - 1]} ${year}`;
}

// Turns a number of stars into "★★★★☆"
export function starsText(stars: number): string {
  return "★".repeat(stars) + "☆".repeat(5 - stars);
}

// Checks that text from the web address (e.g. "bp") is one of our reasons
export function toCareId(value: string | null): CareId | null {
  return CARE_IDS.find((id) => id === value) ?? null;
}
