// The database connection for the booking server (Supabase project "fastserial").
// It uses Supabase's SECRET key, which can read and change everything (patients, bookings),
// so this file must only ever run on our server, never in the website.
import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

// One shared connection. The server never "signs in" to Supabase like a user does.
export const db = createClient(config.supabaseUrl, config.supabaseSecretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Stops with a clear message when the database answered with an error.
export function failIfError(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`Database (${what}): ${error.message}`);
}
