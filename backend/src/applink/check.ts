// "npm run check:applink" — checks that our server can talk to Applink.
// Real mode: only asks how many people are subscribed (no SMS, no money).
// Practice mode: runs a whole pretend booking against the practice Applink (sign-in code, a wrong code,
// charge, payment code (the documented second step), SMS), then asks the practice Applink whether every
// request we sent had the right shape.
import { config } from "../config.js";
import {
  ApplinkError,
  chargeBalance,
  checkPaymentCode,
  checkSignInCode,
  findHiddenId,
  getSubscriberCount,
  getSubscriptionStatus,
  newPaymentId,
  sendSignInCode,
  sendSms,
  unsubscribe,
} from "./client.js";

// Prints one finished check with a green tick.
function passed(text: string): void {
  console.log(`  ✅ ${text}`);
}

// Asks the practice Applink for its list of every request it has seen, with an OK/BAD verdict for each.
async function practiceReport(): Promise<{ verdict: string; service: string | null; problems: string[] }[]> {
  const response = await fetch(`${config.applinkBaseUrl}/__report`);
  return (await response.json()) as { verdict: string; service: string | null; problems: string[] }[];
}

// Runs the checks for the current mode and prints the result in plain words.
async function main(): Promise<void> {
  console.log(`Applink mode: ${config.applinkMode} (${config.applinkBaseUrl})`);
  const seenBefore = config.applinkMode === "practice" ? (await practiceReport()).length : 0;

  const count = await getSubscriberCount();
  passed(`Reached Applink. Subscribers right now: ${count}`);
  if (config.applinkMode === "real") return;

  const reference = await sendSignInCode("01912345678");
  passed("Sign-in code sent (pretend)");
  try {
    await checkSignInCode(reference, "000000");
    throw new Error("The practice wrong code 000000 was accepted, but it should have been refused.");
  } catch (error) {
    if (!(error instanceof ApplinkError) || error.statusCode !== "E1850") throw error;
    passed("A wrong sign-in code is recognised (E1850)");
  }
  const { subscriberId } = await checkSignInCode(reference, "123456");
  passed("Right sign-in code accepted, patient subscribed (pretend)");

  const { codeReference } = await chargeBalance({ subscriberId, amount: "2", paymentId: newPaymentId() });
  passed("Charge of ৳2 sent (pretend, no money moved)");
  if (codeReference) {
    await checkPaymentCode({ requestCorrelator: codeReference, code: "123456", subscriberId });
    passed("Payment code accepted (pretend; the real Applink sends no code for our app)");
  }
  await sendSms(subscriberId, "FastSerial: practice message");
  passed("SMS sent (pretend)");
  await getSubscriptionStatus(subscriberId);
  passed("Subscription status asked (pretend)");
  await unsubscribe(subscriberId);
  passed("Subscription stopped (pretend)");
  await findHiddenId("01912345678");
  passed("Hidden ID lookup sent (pretend)");

  const ours = (await practiceReport()).slice(seenBefore);
  const bad = ours.filter((entry) => entry.verdict !== "OK");
  for (const entry of bad) console.log(`  ❌ ${entry.service}: ${entry.problems.join("; ")}`);
  if (bad.length > 0) throw new Error(`${bad.length} of ${ours.length} requests had the wrong shape.`);
  passed(`The practice Applink checked all ${ours.length} requests: every one had the right shape`);
}

main().then(
  () => console.log("All good."),
  (error: unknown) => {
    const refused = error instanceof Error && /fetch failed|ECONNREFUSED/i.test(`${error.message} ${String(error.cause)}`);
    if (refused && config.applinkMode === "practice") {
      console.error("❌ The practice Applink isn't running. In another Terminal window, run: npm run practice-applink");
    } else {
      console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
    }
    process.exitCode = 1;
  },
);
