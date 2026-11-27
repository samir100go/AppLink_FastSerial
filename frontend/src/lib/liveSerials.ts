/*
  Live "N left" numbers: how many serials each doctor still has free on each day.
  Read straight from the database (the view "serials_left_by_day", which counts real bookings),
  on the patient's phone, when the page opens and then every minute.
  Until that view exists in the database, the old sample numbers are kept, so nothing breaks.
*/
import { useCallback, useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Doctor } from "@/data/doctorTypes";
import type { DayInfo } from "@/lib/days";

// How often the numbers are read again while the page is open (1 minute)
const REFRESH_EVERY_MS = 60_000;

// Free serials per doctor and day, looked up as "doctor id|year-month-day", e.g. "nusrat-jahan|2026-11-28"
export type LiveSerials = Map<string, number>;

type SerialsRow = { doctor_id: string; day: string; serials_left: number };

let browserDatabase: SupabaseClient | null = null;

// Connects to our database from the phone with the public, read-only key (made once, then reused)
function database(): SupabaseClient | null {
  if (browserDatabase) return browserDatabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  browserDatabase = createClient(url, key, { auth: { persistSession: false } });
  return browserDatabase;
}

// Makes the lookup name for one doctor on one day
function lookupKey(doctorId: string, date: string): string {
  return `${doctorId}|${date}`;
}

// Reads the free serials for these doctors over these days; gives null if they can't be read yet
async function loadSerialsLeft(doctorIds: string[], firstDate: string, lastDate: string): Promise<LiveSerials | null> {
  const db = database();
  if (!db || doctorIds.length === 0) return null;
  const { data, error } = await db
    .from("serials_left_by_day")
    .select("doctor_id, day, serials_left")
    .in("doctor_id", doctorIds)
    .gte("day", firstDate)
    .lte("day", lastDate);
  if (error || !data) return null;
  return new Map((data as SerialsRow[]).map((row) => [lookupKey(row.doctor_id, row.day), row.serials_left]));
}

// Keeps the live numbers fresh: reads them now, every minute, and whenever `refresh` is called (e.g. after a booking)
export function useLiveSerials(doctors: Doctor[], days: DayInfo[]): { live: LiveSerials | null; refresh: () => void } {
  const [live, setLive] = useState<LiveSerials | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const idsKey = doctors.map((doctor) => doctor.id).join(",");
  const firstDate = days[0]?.date;
  const lastDate = days[days.length - 1]?.date;

  useEffect(() => {
    if (!firstDate || !lastDate || !idsKey) return;
    let stopped = false;

    // Reads the numbers once and keeps them (unless this page has moved on)
    async function read() {
      const result = await loadSerialsLeft(idsKey.split(","), firstDate!, lastDate!);
      if (!stopped && result) setLive(result);
    }
    read();
    const timer = setInterval(read, REFRESH_EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [idsKey, firstDate, lastDate, refreshCount]);

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), []);
  return { live, refresh };
}

// Puts the live numbers into each doctor's day-by-day list (a day missing from the database counts as full);
// if the live numbers couldn't be read, the doctors are left as they are
export function applyLiveSerials(doctors: Doctor[], live: LiveSerials | null, days: DayInfo[]): Doctor[] {
  if (!live || days.length === 0) return doctors;
  return doctors.map((doctor) => ({
    ...doctor,
    serialsLeft: days.map((day) => live.get(lookupKey(doctor.id, day.date)) ?? 0),
  }));
}
