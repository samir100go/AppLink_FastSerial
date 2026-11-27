/*
  Reads doctors and their reviews from our database (Supabase), using the public
  read-only key. Runs on the server while a page is being prepared, and keeps a
  copy for a few minutes so pages stay fast and the database isn't asked on every visit.
*/
import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import type { CareId, Doctor, DoctorType, Review, ReviewSummary } from "@/data/doctorTypes";

// What a review looks like in the database
type ReviewRow = {
  id: string;
  doctor_id: string;
  date: string;
  stars: number;
  reason: string | null;
  author: string;
  text: string;
};

// What a doctor looks like in the database, with their reviews attached
type DoctorRow = {
  id: string;
  doctor_type: DoctorType;
  name: string;
  gender: "female" | "male";
  degrees: string;
  specialty: string;
  rating: number;
  review_count: number;
  star_counts: number[];
  insights: ReviewSummary["insights"];
  fee: number;
  distance_km: number;
  area: string;
  address: string;
  notes: string;
  badge: "topRated" | "rising" | null;
  chamber_start: number;
  chamber_end: number;
  off_days: number[];
  serials_left: number[];
  latitude: number | null;
  longitude: number | null;
  reviews: ReviewRow[];
};

// The columns we ask for: every doctor column, plus all of the doctor's reviews in the same request
const DOCTOR_COLUMNS =
  "id, doctor_type, name, gender, degrees, specialty, rating, review_count, star_counts, insights, fee, distance_km, " +
  "area, address, notes, badge, chamber_start, chamber_end, off_days, serials_left, latitude, longitude, " +
  "reviews (id, doctor_id, date, stars, reason, author, text)";

// Connects to our database with the public, read-only key (both live in frontend/.env.local)
function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("The Supabase address or key is missing. Add them to frontend/.env.local (see CODEMAP.md).");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

// Turns a review from the database into the shape the screens use
function toReview(row: ReviewRow): Review {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    date: row.date,
    stars: row.stars as Review["stars"],
    reason: row.reason as CareId | null,
    author: row.author,
    text: row.text,
  };
}

// Turns a doctor from the database into the shape the screens use
function toDoctor(row: DoctorRow): Doctor {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    degrees: row.degrees,
    specialty: row.specialty,
    rating: Number(row.rating),
    reviewCount: row.review_count,
    fee: row.fee,
    distanceKm: Number(row.distance_km),
    area: row.area,
    address: row.address,
    notes: row.notes,
    badge: row.badge ?? undefined,
    chamber: { start: row.chamber_start, end: row.chamber_end },
    offDays: row.off_days,
    serialsLeft: row.serials_left,
    doctorType: row.doctor_type,
    reviews: row.reviews.map(toReview),
    summary: { starCounts: row.star_counts as ReviewSummary["starCounts"], insights: row.insights },
    position:
      row.latitude !== null && row.longitude !== null ? { lat: Number(row.latitude), lng: Number(row.longitude) } : null,
  };
}

// Gives every doctor (heart, skin and kidney), in list order, each with their reviews.
// The doctor list page picks the kind of doctor on the phone, so the page can be prepared in advance.
export async function loadAllDoctors(): Promise<Doctor[]> {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await database().from("doctors").select(DOCTOR_COLUMNS).order("list_order");
  if (error) throw new Error(`Couldn't load the doctors: ${error.message}`);
  return (data as unknown as DoctorRow[]).map(toDoctor);
}

// Gives one doctor with their reviews, or null if there's no doctor with that id
export async function loadDoctor(doctorId: string): Promise<Doctor | null> {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await database().from("doctors").select(DOCTOR_COLUMNS).eq("id", doctorId).maybeSingle();
  if (error) throw new Error(`Couldn't load the doctor: ${error.message}`);
  return data ? toDoctor(data as unknown as DoctorRow) : null;
}

// Gives every doctor's id (so each doctor's reviews page can be prepared in advance)
export async function loadDoctorIds(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await database().from("doctors").select("id");
  if (error) throw new Error(`Couldn't load the doctor list: ${error.message}`);
  return data.map((row) => row.id as string);
}
