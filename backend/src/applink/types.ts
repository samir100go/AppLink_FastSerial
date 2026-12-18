// What Applink sends back for each request FastSerial uses.
// Field names follow the official Applink plugin (templates/typescript/applink-types.ts).
// Every field except statusCode and statusDetail may be missing, so the code always has a fallback.

// Fields every Applink answer has. "S1000" means success; anything else is checked by the caller.
export interface ApplinkAnswer {
  statusCode: string;
  statusDetail: string;
  version?: string;
}

// Answer to "how many people are subscribed?" (also our safest "can we reach Applink?" check).
export interface SubscriberCountAnswer extends ApplinkAnswer {
  baseSize?: string;
}

// Answer to "text this number a sign-in code". referenceNo is private: it stays on our server.
export interface SignInCodeAnswer extends ApplinkAnswer {
  referenceNo?: string;
}

// Answer to "is this sign-in code right?". On success Applink subscribes the patient
// and gives us their subscriberId, which we use for payments and SMS from then on.
export interface SignInCheckAnswer extends ApplinkAnswer {
  subscriptionStatus?: string;
  subscriberId?: string;
}

// Answer to "charge this patient" (/caas/direct/debit). For our app it's P1003 WITHOUT a requestCorrelator,
// and the money is taken at once (the payment result arrives about a second later). Applink's docs say
// P1003 means "payment code sent, nothing paid yet"; then requestCorrelator is there.
export interface ChargeAnswer extends ApplinkAnswer {
  externalTrxId?: string;
  requestCorrelator?: string; // only when a payment code was sent; private
  internalTrxId?: string;
}

// Answer to "is this payment code right?" (CaaS step 2, only used if Applink sends payment codes).
// The money is only final when Applink's payment result message (the charging notification) arrives.
export type PaymentCheckAnswer = ApplinkAnswer;

// Answer to "is this subscription on?" (/subscription/getSubscriberChargingInfo). The real Applink calls
// the list subscriberInfo (seen 28 Nov); the docs call it destinationResponses.
export interface SubscriptionStatusAnswer extends ApplinkAnswer {
  subscriberInfo?: { subscriberId?: string; subscriptionStatus?: string }[];
  destinationResponses?: { subscriberId?: string; subscriptionStatus?: string }[];
}

// Answer to "start / stop this subscription" (/subscription/send).
export interface SubscriptionChangeAnswer extends ApplinkAnswer {
  subscriptionStatus?: string;
}

// Answer to "send this SMS".
export interface SmsAnswer extends ApplinkAnswer {
  destinationResponses?: { address?: string; statusCode?: string; statusDetail?: string }[];
}

// The payment result message Applink sends to our payment-results receiver.
export interface PaymentResultMessage {
  externalTrxId?: string;
  statusCode?: string; // S... = paid, P... = partly paid, E... = failed
  statusDetail?: string;
  paidAmount?: string;
  totalAmount?: string; // small t: what the real Applink sends (seen 28 Nov)
  TotalAmount?: string; // capital T: what Applink's docs say, kept just in case
  balanceDue?: string;
  currency?: string;
  internalTrxId?: string;
  timeStamp?: string;
}

// A sign-up notice ("subscription notification"): someone joined or left FastSerial's subscription.
// The real one (seen 29-30 Nov) has subscriberId WITHOUT "tel:" (the 100-character hidden ID), status
// REGISTERED / UNREGISTERED, frequency "daily", timeStamp, applicationId, version.
export interface SubscriptionNotification {
  subscriberId?: string;
  status?: string;
  frequency?: string;
  timeStamp?: string;
  applicationId?: string;
  version?: string;
}

// An SMS a patient sent to 21213 ("SERIAL ..."). sourceAddress is "tel:" + their hidden ID;
// originalSourceAddress is their REAL number ("tel:8801..."), even with number masking on: keep it private.
export interface IncomingSms {
  sourceAddress?: string;
  originalSourceAddress?: string;
  message?: string;
  requestId?: string;
  applicationId?: string;
  encoding?: string;
  version?: string;
}
