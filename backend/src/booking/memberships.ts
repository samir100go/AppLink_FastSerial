// FastSerial Plus memberships (Part 2, steps 7 and 9).
//   start:   the sign-in code was right → a "starting" membership (plus.ts)
//   confirm: Applink's REGISTERED notice for that hidden ID → "active" for the set days, and the first booking
//            gets its serial + SMS. If no notice comes within a minute, we ask Applink ourselves.
//   stop:    every hour FastSerial stops memberships whose days are up (Applink stops charging),
//            and an UNREGISTERED notice ("STOP serial" to 21213, or our own stop) ends a membership.
import { config } from "../config.js";
import { getSubscriptionStatus, PRACTICE_NO_SUBSCRIPTION_NUMBER, unsubscribe, withoutTel } from "../applink/client.js";
import { db, failIfError } from "../db.js";
import { confirmBooking } from "./confirm.js";
import { setStatus } from "./charge.js";
import { note } from "./http.js";
import { plusDays } from "./offerSettings.js";

// Ask Applink ourselves when its REGISTERED notice hasn't come after this long (it took 30 s on 8 Dec).
const CHECK_AFTER_MS = config.applinkMode === "practice" ? 4_000 : 60_000;
// Give up (subscription_failed, spot freed) when the subscription still hasn't started after this long.
const GIVE_UP_AFTER_MS = config.applinkMode === "practice" ? 8_000 : 3 * 60_000;
// Ask Applink at most this often for the same membership while the screen is waiting.
const MIN_TIME_BETWEEN_CHECKS_MS = config.applinkMode === "practice" ? 1_000 : 20_000;
// How often FastSerial looks for memberships to stop.
const STOPPER_EVERY_MS = 60 * 60_000;
// A membership that failed this recently is still confirmed if Applink's REGISTERED arrives late
// (the patient is paying, so they get what they paid for).
const LATE_START_WINDOW_MS = 24 * 60 * 60_000;

type Membership = {
  id: string;
  patient_id: string;
  subscriber_id: string;
  status: string;
  first_booking_id: string | null;
  days: number;
  ends_at: string | null;
  created_at: string;
};
const MEMBERSHIP_FIELDS = "id, patient_id, subscriber_id, status, first_booking_id, days, ends_at, created_at";

// When each membership was last checked with Applink, in memory (so a waiting screen doesn't ask every 2 s).
const lastChecked = new Map<string, number>();

// Practice tests (Mac) and the real server share one database. Practice memberships have made-up IDs
// ("tel:practice-…", see practiceIdFor), and each server only ever looks at its own kind, so a practice test
// can never make a real number a member (and allow real charges), and the Mac can never end a real membership.
const PRACTICE_ID_PATTERN = "tel:practice-%";
// Keeps only this server's kind of membership (practice or real) in a membership query.
function ownKind<Q extends { like: (c: string, p: string) => Q; not: (c: string, o: string, v: string) => Q }>(query: Q): Q {
  return config.applinkMode === "practice"
    ? query.like("subscriber_id", PRACTICE_ID_PATTERN)
    : query.not("subscriber_id", "like", PRACTICE_ID_PATTERN);
}

// Both spellings of an Applink ID, for matching ("tel:" + ID and the ID alone).
function bothSpellings(id: string): string[] {
  const bare = withoutTel(id);
  return [bare, `tel:${bare}`];
}

// Finds a patient's active membership (confirmed and not past its end), or null.
export async function activeMembership(patientId: string): Promise<{ id: string; endsAt: string } | null> {
  const { data, error } = await ownKind(
    db.from("plus_memberships").select("id, ends_at").eq("patient_id", patientId).eq("status", "active").gt("ends_at", new Date().toISOString()),
  )
    .order("ends_at", { ascending: false })
    .limit(1);
  failIfError(error, "find active membership");
  const row = data?.[0] as { id: string; ends_at: string } | undefined;
  return row ? { id: row.id, endsAt: row.ends_at } : null;
}

// Saves a new "starting" membership right after the sign-in code was right (plus.ts).
export async function startMembership(input: {
  patientId: string;
  subscriberId: string;
  bookingId: string;
  consentText: string;
}): Promise<string> {
  const { data, error } = await db
    .from("plus_memberships")
    .insert({
      patient_id: input.patientId,
      subscriber_id: input.subscriberId,
      status: "starting",
      first_booking_id: input.bookingId,
      days: plusDays(),
      consent_text: input.consentText,
    })
    .select("id")
    .single();
  failIfError(error, "start membership");
  return data!.id as string;
}

// Makes one membership active from now for its days, then gives its first booking the serial + SMS.
async function activate(membership: Membership): Promise<void> {
  const now = new Date();
  const endsAt = new Date(now.getTime() + membership.days * 24 * 60 * 60_000);
  const { data, error } = await db
    .from("plus_memberships")
    .update({ status: "active", started_at: now.toISOString(), ends_at: endsAt.toISOString(), ended_at: null, end_reason: null })
    .eq("id", membership.id)
    .in("status", ["starting", "failed"])
    .select("id");
  failIfError(error, "activate membership");
  if ((data ?? []).length === 0) return; // someone else activated it a moment ago
  note(`FastSerial Plus started (${membership.days} day${membership.days === 1 ? "" : "s"})`);
  if (!membership.first_booking_id) return;
  const { data: booking, error: bookingError } = await db
    .from("bookings")
    .select("payment_id")
    .eq("id", membership.first_booking_id)
    .single();
  failIfError(bookingError, "find Plus booking");
  await confirmBooking(booking!.payment_id as string, null);
}

// Applink says this hidden ID's subscription started (REGISTERED): activates the matching "starting"
// memberships (and ones that gave up in the last day, since the patient is now paying). Gives how many.
export async function activateBySubscriber(id: string): Promise<number> {
  const { data: starting, error } = await db
    .from("plus_memberships")
    .select(MEMBERSHIP_FIELDS)
    .in("subscriber_id", bothSpellings(id))
    .eq("status", "starting");
  failIfError(error, "find starting memberships");
  const { data: lateOnes, error: lateError } = await db
    .from("plus_memberships")
    .select(MEMBERSHIP_FIELDS)
    .in("subscriber_id", bothSpellings(id))
    .eq("status", "failed")
    .eq("end_reason", "subscription_failed")
    .gt("created_at", new Date(Date.now() - LATE_START_WINDOW_MS).toISOString());
  failIfError(lateError, "find late memberships");
  const all = [...((starting ?? []) as Membership[]), ...((lateOnes ?? []) as Membership[])];
  for (const membership of all) await activate(membership);
  return all.length;
}

// Applink says this hidden ID's subscription ended (UNREGISTERED: "STOP serial", or our own stop):
// ends the matching active memberships, and fails ones still starting. Matches the membership's own ID and
// the patient's latest ID (it changes when someone re-joins). Gives how many.
export async function endBySubscriber(id: string): Promise<number> {
  const { data: byId, error } = await db
    .from("plus_memberships")
    .select(MEMBERSHIP_FIELDS)
    .in("subscriber_id", bothSpellings(id))
    .in("status", ["starting", "active"]);
  failIfError(error, "find memberships to end");
  const { data: patients, error: patientError } = await db.from("patients").select("id").in("subscriber_id", bothSpellings(id));
  failIfError(patientError, "find patient by ID");
  const patientIds = (patients ?? []).map((p) => p.id as string);
  let byPatient: Membership[] = [];
  if (patientIds.length) {
    const { data, error: byPatientError } = await ownKind(
      db.from("plus_memberships").select(MEMBERSHIP_FIELDS).in("patient_id", patientIds).in("status", ["starting", "active"]),
    );
    failIfError(byPatientError, "find patient's memberships to end");
    byPatient = (data ?? []) as Membership[];
  }
  const unique = new Map([...((byId ?? []) as Membership[]), ...byPatient].map((m) => [m.id, m]));
  for (const membership of unique.values()) {
    if (membership.status === "active") await endMembership(membership.id, "left");
    else await failMembership(membership, "subscription_failed");
  }
  return unique.size;
}

// Marks a membership ended (it was active).
async function endMembership(membershipId: string, reason: string): Promise<void> {
  const { error } = await db
    .from("plus_memberships")
    .update({ status: "ended", ended_at: new Date().toISOString(), end_reason: reason })
    .eq("id", membershipId)
    .eq("status", "active");
  failIfError(error, "end membership");
  note(`FastSerial Plus ended (${reason})`);
}

// Marks a starting membership failed and frees its booking's spot (error subscription_failed on the screen).
async function failMembership(membership: Membership, reason: string): Promise<void> {
  const { error } = await db
    .from("plus_memberships")
    .update({ status: "failed", ended_at: new Date().toISOString(), end_reason: reason })
    .eq("id", membership.id)
    .eq("status", "starting");
  failIfError(error, "fail membership");
  if (membership.first_booking_id) {
    await setStatus(membership.first_booking_id, ["waiting_for_code", "waiting_for_payment"], { status: "failed", failure: "subscription_failed" });
  }
  note("FastSerial Plus didn't start (subscription_failed): spot freed");
}

// Asks Applink whether a starting membership's subscription is on (when its notice is late):
// REGISTERED → active + serial; still not on after 3 minutes → subscription_failed. In practice mode the
// practice number 01933333333 never starts; everyone else does.
async function checkWithApplink(membership: Membership, phone: string | null): Promise<void> {
  let status: string;
  if (config.applinkMode === "practice") {
    status = phone === PRACTICE_NO_SUBSCRIPTION_NUMBER ? "UNREGISTERED" : "REGISTERED";
  } else {
    try {
      status = await getSubscriptionStatus(membership.subscriber_id);
    } catch (error) {
      note(`Couldn't ask Applink about a Plus subscription: ${error instanceof Error ? error.message : String(error)}`);
      status = "";
    }
  }
  if (status === "REGISTERED") {
    note("Plus subscription confirmed by asking Applink (its notice was late)");
    await activate(membership);
  } else if (Date.now() - Date.parse(membership.created_at) > GIVE_UP_AFTER_MS) {
    await failMembership(membership, "subscription_failed");
  }
}

// Called while a screen waits for a Plus booking (GET /bookings/<id>): if Applink's notice is late, asks
// Applink ourselves, at most every 20 seconds.
export async function checkLatePlusBooking(bookingId: string, phone: string | null): Promise<void> {
  const { data, error } = await db.from("plus_memberships").select(MEMBERSHIP_FIELDS).eq("first_booking_id", bookingId).eq("status", "starting").maybeSingle();
  failIfError(error, "find membership for booking");
  const membership = data as Membership | null;
  if (!membership || Date.now() - Date.parse(membership.created_at) < CHECK_AFTER_MS) return;
  if (Date.now() - (lastChecked.get(membership.id) ?? 0) < MIN_TIME_BETWEEN_CHECKS_MS) return;
  lastChecked.set(membership.id, Date.now());
  await checkWithApplink(membership, phone);
}

// Stops one membership whose days are up: asks Applink to end the subscription with the patient's LATEST
// hidden ID (practice: the membership's made-up ID). Applink then stops charging and texts the patient;
// its UNREGISTERED notice arrives too.
async function stopMembership(membership: Membership): Promise<void> {
  const { data, error } = await db.from("patients").select("subscriber_id").eq("id", membership.patient_id).single();
  failIfError(error, "find patient for stop");
  const latestId = config.applinkMode === "practice" ? membership.subscriber_id : (data!.subscriber_id as string);
  try {
    await unsubscribe(latestId);
  } catch (stopError) {
    note(`Couldn't stop a Plus subscription (will try again in an hour): ${stopError instanceof Error ? stopError.message : String(stopError)}`);
    return;
  }
  await endMembership(membership.id, "days_up");
}

// One round of the hourly check: stops memberships whose days are up, and asks Applink about memberships
// still "starting" after 5 minutes (a lost notice).
export async function runPlusStopper(): Promise<void> {
  const { data: due, error } = await ownKind(
    db.from("plus_memberships").select(MEMBERSHIP_FIELDS).eq("status", "active").lte("ends_at", new Date().toISOString()),
  );
  failIfError(error, "find memberships to stop");
  for (const membership of (due ?? []) as Membership[]) await stopMembership(membership);

  const { data: stuck, error: stuckError } = await ownKind(
    db.from("plus_memberships").select(MEMBERSHIP_FIELDS).eq("status", "starting").lt("created_at", new Date(Date.now() - 5 * 60_000).toISOString()),
  );
  failIfError(stuckError, "find stuck memberships");
  for (const membership of (stuck ?? []) as Membership[]) await checkWithApplink(membership, null);
}

// Starts the hourly check (first round one minute after the server starts).
export function startPlusStopper(): void {
  const round = () =>
    runPlusStopper().catch((error: unknown) => note(`Plus stopper problem: ${error instanceof Error ? error.message : String(error)}`));
  setTimeout(round, 60_000).unref();
  setInterval(round, STOPPER_EVERY_MS).unref();
}
