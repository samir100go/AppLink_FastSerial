/*
  Every piece of text shown on screen lives in this one file.
  To add Bangla later, we copy this file, translate it, and add a switch.
  (Doctor names and patient reviews are sample data, so they live in the database: supabase/seed.sql.)
*/
import type { CareId, DoctorType } from "@/data/doctorTypes";
import type { DateOption, DistanceOption, FeeOption, TimeOption } from "@/lib/filters";

// Adds an "s" when there is more than one, e.g. "1 doctor" / "3 doctors"
function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export const words = {
  appName: "FastSerial",
  appTagline: "Find a trusted doctor nearby and get your serial.",
  currency: "৳",

  topBar: {
    profile: "Profile",
  },

  // The search box at the top of the doctor list (tapping it goes back to the Home page)
  search: {
    doctorType: {
      heart: "Heart doctor",
      skin: "Skin doctor",
      kidney: "Kidney doctor",
    } satisfies Record<DoctorType, string>,
    area: "Mohakhali, Dhaka",
    change: "Change your search",
  },

  home: {
    label: "Describe your problem",
    placeholder: "Tell us what's wrong, in Bangla or English",
    search: "Search",
    emptyHint: "Tell us what's wrong first, by typing or with Voice.",
    // "FastSerial AI is reading your description…" (the name is shown in red)
    thinkingName: "FastSerial AI",
    thinking: "is reading your description…",
    browse: "Or browse:",
    browseTypes: {
      heart: "Heart",
      skin: "Skin",
      kidney: "Kidney",
    } satisfies Record<DoctorType, string>,
    // The button under "Or browse": the last list FastSerial AI set, or the default list
    browseList: "Browse doctors list",
  },

  voice: {
    start: "Voice",
    listening: "Listening… tap to stop",
    languageLabel: "Voice language",
    // The language switch next to Voice (short, so it fits on one line with Voice and Search)
    languages: {
      bn: "বাংলা",
      en: "EN",
    },
    languageNames: {
      bn: "Bangla",
      en: "English",
    },
    problems: {
      noMic: "Please allow the microphone to use Voice.",
      failed: "Voice isn't working right now. Please type instead.",
    },
  },

  // The FastSerial AI chat page (/chat) and the "AI Agent" button on the doctor list
  chat: {
    open: "AI Agent",
    title: "FastSerial AI",
    subtitle: "Ask about doctors or your symptoms",
    back: "Back",
    greeting: "Hi! Tell me what's bothering you, or ask about doctors and serials.",
    placeholder: "Type your message…",
    messageLabel: "Your message",
    send: "Send",
    // "FastSerial AI is typing…" (the name is shown in red)
    typing: "is typing…",
    // The button under FastSerial AI's answer, e.g. "See kidney doctors"
    seeDoctors: (doctorType: DoctorType) => `See ${doctorType} doctors`,
  },

  emergency: {
    title: "This could be an emergency",
    call: "Call 999",
  },

  agent: {
    // The problem messages when FastSerial AI can't answer
    errors: {
      too_many_tries: "Too many questions in a short time. Please wait a minute and try again.",
      no_connection: "We couldn't reach FastSerial. Check your internet connection and try again.",
      unknown: "Sorry, FastSerial AI can't answer right now. Please try again in a moment.",
    },
  },

  results: {
    // Turns a number into the heading above the list, e.g. "8 heart doctors"
    count: (n: number, doctorType: DoctorType) => plural(n, `${doctorType} doctor`),
    // The heading above the doctors when the list was set by FastSerial AI (never says "AI": the user's choice)
    bestMatches: "Best matches for you",
    emptyTitle: "No doctors match these filters",
    emptyHint: "Try removing a filter to see more doctors.",
    clearAll: "Clear all filters",
  },

  filters: {
    date: "Date",
    time: "Time",
    distance: "Distance",
    more: "More filters",
    clear: "Clear",
    any: "Any",
    dateOptions: {
      today: "Today",
      tomorrow: "Tomorrow",
      thisWeek: "This week",
    } satisfies Record<DateOption, string>,
    timeOptions: {
      after10am: "After 10 AM",
      after1pm: "After 1 PM",
      after3pm: "After 3 PM",
      after5pm: "After 5 PM",
      after7pm: "After 7 PM",
    } satisfies Record<TimeOption, string>,
    distanceOptions: {
      within1km: "Within 1 km",
      within3km: "Within 3 km",
      within5km: "Within 5 km",
      within10km: "Within 10 km",
    } satisfies Record<DistanceOption, string>,
    feeRange: "Fee range",
    feeOptions: {
      upTo800: "Up to ৳800",
      upTo1000: "Up to ৳1,000",
      upTo1500: "Up to ৳1,500",
    } satisfies Record<FeeOption, string>,
    femaleOnly: "Female doctor only",
    femaleOnlyHint: "Only show doctors who are women",
    // The button at the bottom of "More filters", e.g. "Show 4 doctors"
    show: (n: number) => `Show ${plural(n, "doctor")}`,
  },

  care: {
    question: "What brings you in?",
    reasons: {
      checkup: "Routine check-up",
      bp: "High blood pressure",
      palpitations: "Palpitations",
      cholesterol: "High cholesterol",
      afterHeartAttack: "After a heart attack",
      heartFailure: "Heart failure care",
      // Skin doctors
      acne: "Acne and pimples",
      itchyRash: "Itching or rash",
      fungalInfection: "Fungal infection",
      hairLoss: "Hair loss",
      pigmentation: "Dark spots",
      // Kidney doctors
      kidneyCheck: "Kidney check-up",
      ckd: "Chronic kidney disease",
      dialysis: "Dialysis care",
      kidneyStones: "Kidney stones",
      swelling: "Swelling in legs or face",
    } satisfies Record<CareId, string>,
    // The small grey line above a patient quote that matches the chosen reason
    quoteLabels: {
      checkup: "From a patient who came for a check-up",
      bp: "From a patient treated for high blood pressure",
      palpitations: "From a patient treated for palpitations",
      cholesterol: "From a patient treated for high cholesterol",
      afterHeartAttack: "From a patient recovering from a heart attack",
      heartFailure: "From a patient with heart failure",
      acne: "From a patient treated for acne",
      itchyRash: "From a patient treated for itching or a rash",
      fungalInfection: "From a patient treated for a fungal infection",
      hairLoss: "From a patient treated for hair loss",
      pigmentation: "From a patient treated for dark spots",
      kidneyCheck: "From a patient who came for a kidney check-up",
      ckd: "From a patient with chronic kidney disease",
      dialysis: "From a dialysis patient or their family",
      kidneyStones: "From a patient treated for kidney stones",
      swelling: "From a patient treated for swelling",
    } satisfies Record<CareId, string>,
    // The heading above several matching reviews in the doctor pop-up
    quoteLabelsMany: {
      checkup: "From patients who came for a check-up",
      bp: "From patients treated for high blood pressure",
      palpitations: "From patients treated for palpitations",
      cholesterol: "From patients treated for high cholesterol",
      afterHeartAttack: "From patients recovering from a heart attack",
      heartFailure: "From patients with heart failure",
      acne: "From patients treated for acne",
      itchyRash: "From patients treated for itching or a rash",
      fungalInfection: "From patients treated for a fungal infection",
      hairLoss: "From patients treated for hair loss",
      pigmentation: "From patients treated for dark spots",
      kidneyCheck: "From patients who came for a kidney check-up",
      ckd: "From patients with chronic kidney disease",
      dialysis: "From dialysis patients and their families",
      kidneyStones: "From patients treated for kidney stones",
      swelling: "From patients treated for swelling",
    } satisfies Record<CareId, string>,
    recentQuote: "Recent patient review",
  },

  badges: {
    topRated: "Top rated nearby",
    rising: "Rising doctor",
  },

  doctor: {
    reviews: "reviews",
    fee: "Consultation fee",
    kmAway: (km: number) => `${km} km`,
  },

  days: {
    today: "Today",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    // The small line at the bottom of a day box, e.g. "5 left"
    left: (n: number) => `${n} left`,
    full: "Full",
    closed: "Closed",
  },

  time: {
    am: "AM",
    pm: "PM",
  },

  popup: {
    label: "Doctor details",
    close: "Close",
    pickDay: "Pick a day",
    pickHint: "Tap a day to see the chamber time.",
    getSerialFor: (day: string) => `Get serial for ${day}`,
    pickFirst: "Pick a day first",
    // The link under the patient quote, e.g. "Read all 412 reviews"
    readAllReviews: (n: number) => `Read all ${n} reviews`,
  },

  reviews: {
    title: "Patient reviews",
    back: "Back",
    total: (n: number) => plural(n, "review"),
    // Read out for the star bars, e.g. "5 stars: 370 reviews"
    barLabel: (stars: number, count: number) => `${plural(stars, "star")}: ${plural(count, "review")}`,
    // Read out for a review's stars, e.g. "4 out of 5 stars"
    starsLabel: (stars: number) => `${stars} out of 5 stars`,
    all: "All reviews",
    aiInsight: "AI Insight",
    insightTitle: "What patients mention most",
    summarisedFrom: (n: number) => `Summarised from ${plural(n, "review")}`,
    mostRecent: "Most recent reviews",
  },

  map: {
    open: "Map",
    label: "Map of nearby doctors",
    backToList: "List",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    youAreHere: "You are here",
    matches: "Matches your filters",
    outside: "Outside your filters",
    // Read out for a pin, e.g. "1: Dr. Nusrat Jahan" or "Dr. Arif Hossain, outside your filters"
    pinLabel: (number: number | null, name: string) => (number ? `${number}: ${name}` : `${name}, outside your filters`),
    // The line on the pin's preview card, e.g. "Next free: Fri 28 · 5 left"
    nextFree: (day: string, left: number) => `Next free: ${day} · ${left} left`,
    noFreeSerial: "No free serials in the next 2 weeks",
    openDoctor: "See details and days",
    loadFailed: "The map couldn't load. Check your internet connection and try again.",
  },

  booking: {
    title: "Get a serial",
    doneTitle: "Your serial",
    back: "Back",
    wait: "Please wait…",
    loading: "Loading…",
    startAgain: "Start again",
    pickAnotherDay: "Pick another day",
    signInAgain: "Please sign in again.",
    phoneTitle: "Enter your Banglalink number",
    phoneHint: "We'll text you a code to sign in. Joining FastSerial is free.",
    phoneLabel: "Banglalink number",
    phonePlaceholder: "019XXXXXXXX",
    sendCode: "Send code",
    // The number screen from the second booking on (the number this phone signed in with)
    continueWith: (phone: string) => `Continue with ${phone}`,
    useDifferentNumber: "Use a different number",
    useSavedInstead: (phone: string) => `Use ${phone} instead`,
    // e.g. "Enter the code we texted to 019•••••678"
    signInCodeTitle: (maskedPhone: string) => `Enter the code we texted to ${maskedPhone}`,
    signInCodeLabel: "Sign-in code",
    signIn: "Sign in",
    confirmTitle: "Confirm your serial",
    // e.g. "Booking fee: ৳2 (+VAT)"
    feeTitle: (amount: string) => `Booking fee: ${amount} (+VAT)`,
    // e.g. "...part of the ৳1,000 consultation fee, so you'll pay only ৳998 at the chamber."
    feeText: (fee: string, rest: string) =>
      `Paid now from your Banglalink balance. It's part of the ${fee} consultation fee, so you'll pay only ${rest} at the chamber.`,
    pay: (amount: string) => `Pay ${amount}`,
    payCodeTitle: "Enter the payment code we texted you",
    payCodeLabel: "Payment code",
    confirmPayment: "Confirm payment",
    waitingTitle: "Confirming your payment…",
    stillWaiting: "Still waiting for Banglalink to confirm. We'll text you your serial as soon as it's confirmed.",
    yourSerialIs: "Your serial is",
    // e.g. "You've paid ৳2 of the ৳1,000 fee. Pay the remaining ৳998 at the chamber when you visit."
    paidPart: (amount: string, fee: string, rest: string) =>
      `You've paid ${amount} of the ${fee} fee. Pay the remaining ${rest} at the chamber when you visit.`,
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
      not_enough_balance: "Not enough balance for ৳2 (+VAT). Please recharge and try again.",
      payment_failed: "The payment didn't go through. Please try again.",
      no_connection: "We couldn't reach FastSerial. Check your internet connection and try again.",
      unknown: "Something went wrong. Please try again.",
    },
  },
};
