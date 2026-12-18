// "npm run remind:now" — sends one number's reminder SMS straight away, for testing and filming.
// "npm run remind:now cancel" — sends that number's how-to-cancel SMS again instead.
// "npm run remind:now review" — asks that number for a review instead, without waiting for 10 PM.
// "npm run remind:now waitlist" — pretends an earlier serial was cancelled and offers it to that number only.
// It asks for the number (so it never ends up in a chat or a command history) and texts only that number.
// Free: FastSerial's SMS cost the patient nothing. The ready-to-paste commands are in TERMINAL.md.
import { createInterface } from "node:readline/promises";
import { cancelInfoNow } from "./cancel.js";
import { toLocalNumber } from "./phone.js";
import { remindNow } from "./reminders.js";
import { askForReviewNow } from "./reviews.js";
import { waitlistNow } from "./waitlist.js";

// What can be sent: the word after the command, the question on screen, and who does it.
const KINDS: Record<string, { ask: string; send: (phone: string) => Promise<string> }> = {
  reminder: { ask: "Banglalink number to remind: ", send: (phone) => remindNow(phone) },
  cancel: { ask: "Banglalink number to send the how-to-cancel SMS: ", send: cancelInfoNow },
  review: { ask: "Banglalink number to ask for a review: ", send: askForReviewNow },
  waitlist: { ask: "Banglalink number to test the waitlist with: ", send: waitlistNow },
};

// Asks for the number, sends the chosen SMS, and prints what happened.
async function main(): Promise<void> {
  const kind = KINDS[process.argv[2] ?? "reminder"];
  if (!kind) throw new Error(`Unknown word "${process.argv[2]}". Use nothing, cancel, review or waitlist.`);
  const question = createInterface({ input: process.stdin, output: process.stdout });
  const phone = toLocalNumber(await question.question(kind.ask));
  question.close();
  console.log(phone ? await kind.send(phone) : "That isn't a Bangladeshi mobile number.");
}

main().catch((error: unknown) => {
  console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
