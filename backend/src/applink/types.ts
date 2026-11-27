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

// Answer to "start a payment" (CaaS step 1). P1003 = the payment code is on its way; nothing is paid yet.
export interface PaymentStartAnswer extends ApplinkAnswer {
  externalTrxId?: string;
  requestCorrelator?: string; // needed to check the payment code; private
  internalTrxId?: string;
}

// Answer to "is this payment code right?" (CaaS step 2). The money is only final
// when Applink's payment result message (the charging notification) arrives.
export type PaymentCheckAnswer = ApplinkAnswer;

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
  TotalAmount?: string; // capital T, as Applink sends it
  balanceDue?: string;
  internalTrxId?: string;
  timeStamp?: string;
}
