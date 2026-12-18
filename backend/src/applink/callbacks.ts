// The four addresses Applink sends messages to (its "callbacks"):
//   POST /api/applink/<secret>/sms/receive                 a patient texted "SERIAL ..." to 21213
//   POST /api/applink/<secret>/sms/report                  an SMS we sent was delivered (or failed)
//   POST /api/applink/<secret>/subscription/notify         a patient joined or left our SMS service
//   POST /api/applink/<secret>/caas/charging-notification  a payment from a patient's balance finished
//
// Applink's rule: answer every message straight away with HTTP 200 and
// {"statusCode":"S1000","statusDetail":"Success"}, even if the message looks wrong,
// and do the real work afterwards. The real work: saving a note to the log for every message;
// for payment results, confirming the booking (serial number + SMS); for sign-up notices and incoming SMS,
// keeping each patient's latest hidden ID (booking/subscribers.ts) cancelling, the waitlist and reviews by SMS (booking/cancel.ts, waitlist.ts, reviews.ts).
import { Router, text, type NextFunction, type Request, type Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { writeLogLine } from "../log.js";
import { onCancelText } from "../booking/cancel.js";
import { settlePayment } from "../booking/confirm.js";
import { onReviewText } from "../booking/reviews.js";
import { onIncomingSms, onSubscriptionChange } from "../booking/subscribers.js";
import { offerEarlierSerial, onSwitchText } from "../booking/waitlist.js";
import type { IncomingSms, PaymentResultMessage, SubscriptionNotification } from "./types.js";

const SUCCESS = { statusCode: "S1000", statusDetail: "Success" } as const;

type CallbackKind =
  | "sms-receive"
  | "sms-delivery-report"
  | "subscription-notification"
  | "charging-notification"
  | "unreadable";

type Body = Record<string, unknown>;

// Checks the secret word in the address, comparing it in a way that doesn't leak hints to attackers.
function isCorrectSecret(given: unknown): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(config.callbackSecret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Turns the raw message text into an object, or gives back null if it isn't valid JSON.
function parseBody(raw: unknown): Body | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Body) : null;
  } catch {
    return null;
  }
}

// Replaces our Applink password with "[hidden]". Applink puts it inside subscription
// messages, and it must never be written to a log.
function hidePassword(body: Body): Body {
  const copy: Body = {};
  for (const [key, value] of Object.entries(body)) {
    copy[key] = key.toLowerCase() === "password" ? "[hidden]" : value;
  }
  return copy;
}

// Tells a delivery report apart from a patient's SMS by its fields, in case Applink
// sends delivery reports to the SMS receive address.
function looksLikeDeliveryReport(body: Body | null): boolean {
  return body !== null && "deliveryStatus" in body;
}

// Checks whether the message names a different Applink app than ours (only once we know our app ID).
function isForAnotherApp(body: Body | null): boolean {
  if (!config.applinkAppId || !body || typeof body.applicationId !== "string") return false;
  return body.applicationId !== config.applinkAppId;
}

// Saves one note about a received Applink message to the log, with the password hidden.
async function recordMessage(kind: CallbackKind, req: Request): Promise<void> {
  const body = parseBody(req.body);
  await writeLogLine(config.callbackLogFile, {
    kind,
    from: req.ip,
    readable: body !== null,
    ignoredBecauseWrongApp: isForAnotherApp(body) || undefined,
    message: body ? hidePassword(body) : undefined,
    rawLength: typeof req.body === "string" ? req.body.length : 0,
  });
}

// Makes a handler that answers Applink at once, then saves the note in the background.
// If `afterwards` is given, it then does the real work with the message (only for readable
// messages meant for our app), e.g. confirming a booking when a payment result arrives.
function acknowledgeThenRecord(
  kind: CallbackKind | ((req: Request) => CallbackKind),
  afterwards?: (body: Body) => Promise<void>,
) {
  return (req: Request, res: Response): void => {
    res.status(200).json(SUCCESS);
    const resolvedKind = typeof kind === "function" ? kind(req) : kind;
    setImmediate(() => {
      recordMessage(resolvedKind, req).catch((error: unknown) => {
        console.error("Could not save Applink message to the log:", error);
      });
      const body = parseBody(req.body);
      if (afterwards && body && !isForAnotherApp(body)) {
        afterwards(body).catch((error: unknown) => {
          console.error(`Could not handle Applink ${resolvedKind}:`, error instanceof Error ? error.message : error);
        });
      }
    });
  };
}

// Decides whether a message at the SMS receive address is a patient's SMS or a delivery report.
function smsReceiveKind(req: Request): CallbackKind {
  return looksLikeDeliveryReport(parseBody(req.body)) ? "sms-delivery-report" : "sms-receive";
}

// Stops anyone who doesn't know the secret word, answering "Not found" as if the address didn't exist.
function requireSecret(req: Request, res: Response, next: NextFunction): void {
  if (isCorrectSecret(req.params.secret)) {
    next();
  } else {
    res.status(404).type("text").send("Not found");
  }
}

// If a message can't even be read (for example, far too big), still answer Applink with S1000.
function answerEvenOnBrokenMessages(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (!res.headersSent) res.status(200).json(SUCCESS);
  writeLogLine(config.callbackLogFile, {
    kind: "unreadable",
    from: req.ip,
    path: req.path,
    problem: error instanceof Error ? error.message : String(error),
  }).catch(() => undefined);
}

export const applinkCallbacks = Router({ mergeParams: true });

applinkCallbacks.use(requireSecret);
// Read every message as plain text first, so a broken message can't crash anything.
applinkCallbacks.use(text({ type: () => true, limit: "100kb" }));

// A patient's SMS also updates their hidden ID if it changed, "serial cancel 1" cancels a booking
// (booking/cancel.ts) and offers its serial to the waitlist, "serial switch 1" takes such an offer
// (booking/waitlist.ts), and "serial Rahim 5 Very kind" is a review (booking/reviews.ts). Not for delivery reports sent here by mistake.
applinkCallbacks.post(
  "/sms/receive",
  acknowledgeThenRecord(smsReceiveKind, async (body) => {
    if (looksLikeDeliveryReport(body)) return;
    await onIncomingSms(body as IncomingSms);
    const freed = await onCancelText(body as IncomingSms);
    if (freed) await offerEarlierSerial(freed);
    await onSwitchText(body as IncomingSms);
    await onReviewText(body as IncomingSms);
  }),
);
applinkCallbacks.post("/sms/report", acknowledgeThenRecord("sms-delivery-report"));
// Sign-up notices (REGISTERED / UNREGISTERED) are matched to patients by their hidden ID.
applinkCallbacks.post(
  "/subscription/notify",
  acknowledgeThenRecord("subscription-notification", (body) => onSubscriptionChange(body as SubscriptionNotification)),
);
// Payment results also confirm the booking: serial number + confirmation SMS (booking/confirm.ts).
applinkCallbacks.post(
  "/caas/charging-notification",
  acknowledgeThenRecord("charging-notification", (body) => settlePayment(body as PaymentResultMessage)),
);

applinkCallbacks.use(answerEvenOnBrokenMessages);
