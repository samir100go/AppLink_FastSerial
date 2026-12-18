/*
  Every piece of booking text shown on screen (the "Get serial" pages): the number screen,
  the offer cards, the code screens, waiting, the serial, and the problem messages.
  Moved out of words.ts on 9 Dec (it had grown past 300 lines; the user's choice 5A);
  the screens still use it as `words.booking`.
*/

export const bookingWords = {
  title: "Get a serial",
  doneTitle: "Your serial",
  back: "Back",
  wait: "Please wait…",
  loading: "Loading…",
  startAgain: "Start again",
  pickAnotherDay: "Pick another day",
  signInAgain: "Please sign in again.",
  // The number screen. No grey line under the title and no code sent from here any more
  // (two-offer booking, 3 Dec / 9 Dec: the offer cards come next and explain the rest)
  phoneTitle: "Enter your Banglalink number",
  phoneLabel: "Banglalink number",
  phonePlaceholder: "019XXXXXXXX",
  continue: "Continue",
  // The number screen from the second booking on (the number this phone signed in with)
  continueWith: (phone: string) => `Continue with ${phone}`,
  useDifferentNumber: "Use a different number",
  useSavedInstead: (phone: string) => `Use ${phone} instead`,

  // The offer choice screen (two-offer booking, step 1): two stacked cards
  offersTitle: "Choose how to pre-book",
  offerName: { plus: "FastSerial Plus", prebook: "Pre-book only" },
  // The badge on each card, e.g. "SAVE ৳100"
  save: (amount: string) => `SAVE ${amount}`,
  // e.g. "Pre-book now: ৳97" (whole taka; the exact amount only shows on the last button)
  prebookNow: (amount: string) => `Pre-book now: ${amount}`,
  // What each offer includes (shown with +). "30 days" is the launch length: while testing, the real
  // length shows in the "For testing: …" bracket on the last button instead (the user's choice 9C)
  offerIncludes: {
    plus: [
      "SMS confirmation",
      "Reminder before your visit",
      "Cancel by SMS",
      "Waitlist SMS when a serial opens up",
      "1 follow-up with the doctor by chat",
      "Check-in SMS after your visit",
      "Rate your doctor by SMS",
      "Stops by itself after 30 days",
    ],
    prebook: ["Serial number on screen"],
  },
  // What each offer leaves out (shown with −)
  offerLeavesOut: { plus: [] as string[], prebook: ["No SMS features"] },
  // The card buttons, e.g. "Choose Plus · ৳97"
  chooseOffer: {
    plus: (amount: string) => `Choose Plus · ${amount}`,
    prebook: (amount: string) => `Choose pre-book · ${amount}`,
  },
  // Under every button, e.g. "Pay ৳1,303 at the chamber" (the amount always comes from the server)
  payAtChamber: (amount: string) => `Pay ${amount} at the chamber`,

  // The bracket on the last button while Applink charges testing prices (from the server's testingCharge;
  // the user's wording, 9C), e.g. "(For testing: Applink charges ৳1.39 a day; Plus stops after 1 day)"
  testingPerDay: (amount: string, days?: number) =>
    days
      ? `(For testing: Applink charges ${amount} a day; Plus stops after ${days} ${days === 1 ? "day" : "days"})`
      : `(For testing: Applink charges ${amount} a day)`,
  testingPerBooking: (amount: string) => `(For testing: Applink charges ${amount})`,

  // The Plus code screen (two-offer booking, step 2), e.g. "Enter the code we texted to 019•••••678"
  signInCodeTitle: (maskedPhone: string) => `Enter the code we texted to ${maskedPhone}`,
  signInCodeLabel: "Sign-in code",
  // e.g. "Typing this code starts FastSerial Plus: ৳97.30 from your balance (৳70 + tax), for 30 days."
  // ("30 days" is the launch length; while testing, the bracket on the button gives the real one)
  plusCodeSentence: (exact: string, beforeTax: string) =>
    `Typing this code starts FastSerial Plus: ${exact} from your balance (${beforeTax} + tax), for 30 days.`,
  startPlus: (exact: string) => `Start Plus & book · ${exact}`,
  // While Banglalink starts Plus (about 30 seconds with the real Applink, sometimes up to 3 minutes)
  plusWaitingTitle: "Starting FastSerial Plus…",
  plusWaitingHint: "Banglalink is confirming. This usually takes under a minute.",

  // The member screen (step 3): a FastSerial Plus member's next serials, e.g. "You have FastSerial Plus until 2 Jan"
  memberUntil: (date: string) => `You have FastSerial Plus until ${date}`,
  // e.g. "This serial: ৳14 ahead, save ৳50 · SMS features on"
  memberThisSerial: (ahead: string, saved: string) => `This serial: ${ahead} ahead, save ${saved} · SMS features on`,
  bookForMember: (exact: string) => `Book for ${exact}`,

  payCodeTitle: "Enter the payment code we texted you",
  payCodeLabel: "Payment code",
  confirmPayment: "Confirm payment",
  waitingTitle: "Confirming your payment…",
  stillWaiting: "Still waiting for Banglalink to confirm. We'll text you your serial as soon as it's confirmed.",
  yourSerialIs: "Your serial is",
  // The pre-book only pay screen (step 4), e.g. "৳13.90 from the Banglalink balance of 019•••••678"
  prebookFrom: (exact: string, maskedPhone: string) => `${exact} from the Banglalink balance of ${maskedPhone}`,
  prebookNoSms: "No SMS with pre-book only: your serial shows on the next screen.",
  payAndBook: (exact: string) => `Pay ${exact} & book`,
  // On the serial screen instead of the SMS note
  screenshotTip: "No SMS with pre-book only: take a screenshot.",

  // The serial screen, e.g. "You pre-booked for ৳97 and saved ৳100. Pay ৳803 at the chamber."
  prebookedLine: (paid: string, saved: string, rest: string) =>
    `You pre-booked for ${paid} and saved ${saved}. Pay ${rest} at the chamber.`,
  sentBySms: "We've also sent this by SMS from 21213.",
  done: "Done",
  // The problem messages, one per problem code the booking server can send back
  errors: {
    not_banglalink: "Banglalink numbers only for now.",
    number_not_allowed: "This number can't use FastSerial yet. We're still testing with Banglalink.",
    bad_number: "Please enter an 11-digit Banglalink number (starting 019 or 014).",
    too_many_tries: "Too many tries. Please wait a few minutes and try again.",
    applink_down: "Banglalink isn't answering right now. Please try again in a minute.",
    wrong_code: "That code isn't right. Try again.",
    code_expired: "This code has expired.",
    day_full: "Sorry, this day just filled up. Please pick another day.",
    day_closed: "The chamber is closed that day. Please pick another day.",
    bad_day: "This day can't be booked. Please pick another day.",
    not_enough_balance: "Not enough balance. Please recharge and try again.",
    payment_failed: "The payment didn't go through. Please try again.",
    no_connection: "We couldn't reach FastSerial. Check your internet connection and try again.",
    unknown: "Something went wrong. Please try again.",
    // Two-offer booking (9 Dec)
    subscription_failed: "FastSerial Plus didn't start, so nothing was booked. Please try again in a few minutes.",
    not_member: "Your FastSerial Plus has ended. Please choose how to pre-book.",
    offer_off: "Pre-book only isn't available right now. Please choose FastSerial Plus.",
  },
};
