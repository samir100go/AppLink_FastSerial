// Keeps each patient's LATEST Applink hidden ID, so our SMS keep reaching them.
// With number masking on, Applink never tells us the phone number in a sign-up notice: it sends a hidden ID,
// and that ID CHANGES every time someone leaves and joins again (found 29 Nov). So:
//   - signing in with a code saves the newest ID with the typed number (signIn.ts);
//   - an incoming SMS gives both the real number and the newest hidden ID, so the saved ID is updated here;
//   - sign-up notices (REGISTERED / UNREGISTERED) are matched by ID, always compared without "tel:":
//     REGISTERED starts a waiting FastSerial Plus membership (and its serial), UNREGISTERED ends one.
// Called by the Applink receivers (applink/callbacks.ts), after Applink already got its S1000 answer.
import { toSubscriberAddress, withoutTel } from "../applink/client.js";
import type { IncomingSms, SubscriptionNotification } from "../applink/types.js";
import { db, failIfError } from "../db.js";
import { note } from "./http.js";
import { activateBySubscriber, endBySubscriber } from "./memberships.js";
import { toLocalNumber } from "./phone.js";

// Finds the patients saved with this Applink ID (saved with or without "tel:").
export async function patientsWithId(id: string): Promise<{ id: string; phone: string }[]> {
  const bare = withoutTel(id);
  if (!bare) return [];
  const { data, error } = await db.from("patients").select("id, phone").in("subscriber_id", [bare, `tel:${bare}`]);
  failIfError(error, "find patient by Applink ID");
  return (data ?? []) as { id: string; phone: string }[];
}

// Handles one sign-up notice from Applink: REGISTERED starts the FastSerial Plus membership waiting for it
// (the first booking gets its serial + SMS); UNREGISTERED ("STOP serial", or our own stop) ends one.
export async function onSubscriptionChange(message: SubscriptionNotification): Promise<void> {
  const id = withoutTel(String(message.subscriberId ?? ""));
  const status = String(message.status ?? "").toUpperCase();
  if (!id) {
    note("Sign-up notice without an ID: ignored");
    return;
  }
  if (status === "REGISTERED" && (await activateBySubscriber(id)) > 0) return;
  if (status === "UNREGISTERED" && (await endBySubscriber(id)) > 0) return;
  const known = (await patientsWithId(id)).length > 0;
  if (status === "REGISTERED") {
    note(known ? "Sign-up notice: a patient's subscription started (REGISTERED)"
               : "Sign-up notice: someone joined who isn't a saved patient (e.g. by SMS); their next SMS or sign-in links them");
  } else if (status === "UNREGISTERED") {
    note(known ? "Sign-up notice: a patient left (UNREGISTERED); SMS can't reach them until they join again"
               : "Sign-up notice: someone who isn't a saved patient left (UNREGISTERED)");
  } else {
    note(`Sign-up notice with status ${status || "(none)"}${known ? " for a saved patient" : ""}`);
  }
}

// Handles one incoming SMS: if the sender is a saved patient whose hidden ID changed (they left and joined
// again), saves the new ID. The real number comes in originalSourceAddress ("tel:8801...") and is never logged.
export async function onIncomingSms(message: IncomingSms): Promise<void> {
  const id = withoutTel(String(message.sourceAddress ?? ""));
  const phone = toLocalNumber(withoutTel(String(message.originalSourceAddress ?? "")));
  if (!id || !phone) return;
  const newId = toSubscriberAddress(id);
  const { data, error } = await db
    .from("patients")
    .update({ subscriber_id: newId })
    .eq("phone", phone)
    .not("subscriber_id", "in", `(${id},${newId})`)
    .select("id");
  failIfError(error, "update patient's Applink ID");
  if ((data ?? []).length > 0) note("Incoming SMS: a patient's hidden ID changed (left and joined again), saved the new one");
}
