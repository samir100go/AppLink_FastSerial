/*
  The booking "brain": which step the patient is on, what each button does, and the problem
  message to show. Two-offer booking (9 Dec):
    number → offer cards → "Choose Plus" → Plus code (typing it starts Plus) → waiting → serial
    number → (a Plus member's saved number) member screen → "Book for ৳13.90" → waiting → serial
    number → offer cards → "Choose pre-book" → pay screen → "Pay ৳13.90 & book" (no sign-in;
      a payment code only if the server asks) → waiting → serial (no SMS: "take a screenshot")
  Progress is saved on the phone (bookingProgress.ts) and the waiting is done by useBookingStatus.ts.
*/
import { useCallback, useState } from "react";
import {
  BookingProblem,
  bookAsMember,
  checkPlusCode,
  checkPrebookCode,
  failedBookingProblem,
  getOffers,
  sendPlusCode,
  startPrebook,
  type Offer,
  type OfferId,
  type OffersAnswer,
  type ProblemCode,
} from "@/lib/bookingApi";
import { firstProgress, saveProgress, type NextProgress, type Progress } from "@/lib/bookingProgress";
import { memberTexts, plusCodeTexts, prebookPayTexts, toShownText } from "@/lib/offerTexts";
import { maskPhoneNumber, tidyPhoneNumber } from "@/lib/phoneNumber";
import { forgetPass, getSavedPass, getSavedPhone, savePass } from "@/lib/signInPass";
import { useBookingStatus } from "@/lib/useBookingStatus";

// Banglalink numbers start with 019 or 014 (the booking server checks this too)
function isBanglalink(phone: string): boolean {
  return phone.startsWith("019") || phone.startsWith("014");
}

// Finds one offer in the server's answer
function findOffer(offers: OffersAnswer | undefined, id: OfferId): Offer | undefined {
  return offers?.offers.find((offer) => offer.id === id);
}

// The booking flow for one doctor on one day (only use it on the phone, not on the server)
export function useBooking(doctorId: string, date: string) {
  const [progress, setProgress] = useState<Progress>(() => firstProgress(doctorId, date));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ProblemCode | null>(null);
  const [stillWaiting, setStillWaiting] = useState(false);
  // The number this phone signed in with last time (shown as "Continue with 01912345678"), or null
  const [savedPhone, setSavedPhone] = useState<string | null>(() => getSavedPhone());

  // Moves to another step, saves it, and clears any old problem message
  const goTo = useCallback(
    (next: NextProgress) => {
      const saved = { ...next, savedAt: Date.now() };
      saveProgress(doctorId, date, saved);
      setProgress(saved);
      setProblem(null);
      setStillWaiting(false);
    },
    [doctorId, date],
  );

  // What every later step keeps: the number and the offers shown
  const kept = { phone: progress.phone, maskedPhone: progress.maskedPhone, offers: progress.offers };

  // Sends the patient back to the phone screen when their saved sign-in is no longer valid
  function signInAgain() {
    forgetPass();
    setSavedPhone(null);
    goTo({ step: "phone" });
    setProblem("signed_out");
  }

  // Runs one request to the server: shows "Please wait…" meanwhile, and turns problems into messages
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch (error) {
      const code = error instanceof BookingProblem ? error.code : "unknown";
      if (code === "signed_out") signInAgain();
      else setProblem(code);
    } finally {
      setBusy(false);
    }
  }

  // Asks the server for this patient's offers. A Plus member (known from the pass) goes to the member
  // screen; everyone else sees the offer cards. A pass the server no longer accepts is forgotten.
  async function showOffers(phone: string, pass: string | null) {
    let offers: OffersAnswer;
    try {
      offers = await getOffers(doctorId, date, pass);
    } catch (error) {
      if (!(pass && error instanceof BookingProblem && error.code === "signed_out")) throw error;
      forgetPass();
      setSavedPhone(null);
      offers = await getOffers(doctorId, date, null);
    }
    const isMember = Boolean(offers.member && findOffer(offers, "member"));
    goTo({ step: isMember ? "member" : "offers", phone, maskedPhone: maskPhoneNumber(phone), offers });
  }

  // Number screen, "Continue": checks the typed number (no code is sent here), then shows the offers.
  // The number this phone signed in with sends its saved pass; any other number sends none.
  function continueWithNumber(typed: string) {
    const phone = tidyPhoneNumber(typed);
    if (!phone) {
      setProblem("bad_number");
      return;
    }
    if (!isBanglalink(phone)) {
      setProblem("not_banglalink");
      return;
    }
    run(() => showOffers(phone, phone === savedPhone ? getSavedPass() : null));
  }

  // Number screen, "Continue with 01912345678": the number this phone signed in with last time
  function continueWithSaved() {
    if (savedPhone) run(() => showOffers(savedPhone, getSavedPass()));
    else signInAgain();
  }

  // Offer cards. "Choose pre-book · ৳14": the pay screen (nothing is sent yet).
  // "Choose Plus · ৳97": texts the sign-in code and holds the spot for 5 minutes (no money moves);
  // the code screen's exact words go with it as the agreement record.
  function chooseOffer(offerId: "plus" | "prebook") {
    const offer = findOffer(progress.offers, offerId);
    const phone = progress.phone;
    if (!offer || !phone) return;
    if (offerId === "prebook") return goTo({ ...kept, step: "prebookPay", chosen: "prebook" });
    run(async () => {
      const { signInId } = await sendPlusCode(phone, doctorId, date, toShownText(plusCodeTexts(offer)));
      goTo({ ...kept, step: "plusCode", chosen: "plus", signInId });
    });
  }

  // Plus code screen: typing the code starts Plus and books the serial (then we wait for Banglalink),
  // or the server says this number already has Plus (then the member screen)
  function checkPlus(code: string) {
    run(async () => {
      const answer = await checkPlusCode(progress.signInId ?? "", code);
      savePass(answer.pass, progress.phone);
      setSavedPhone(progress.phone ?? null);
      if (answer.alreadyMember) {
        await showOffers(progress.phone ?? "", answer.pass);
        return;
      }
      goTo({ ...kept, step: "waiting", chosen: "plus", bookingId: answer.bookingId });
    });
  }

  // Member screen, "Book for ৳13.90": real Applink takes the money at this tap. If Plus has ended in the
  // meantime ("not_member"), the offer cards come back with a message.
  function bookMember() {
    const offer = findOffer(progress.offers, "member");
    const plusUntil = progress.offers?.member?.plusUntil ?? "";
    const pass = getSavedPass();
    if (!offer) return;
    if (!pass) return signInAgain();
    run(async () => {
      try {
        const { bookingId } = await bookAsMember(pass, doctorId, date, toShownText(memberTexts(offer, plusUntil)));
        goTo({ ...kept, step: "waiting", chosen: "member", bookingId });
      } catch (error) {
        if (!(error instanceof BookingProblem && error.code === "not_member")) throw error;
        await showOffers(progress.phone ?? "", pass);
        setProblem("not_member");
      }
    });
  }

  // Pre-book only pay screen, "Pay ৳13.90 & book": real Applink takes the money at this tap (no sign-in).
  // The practice server asks for a payment code first. If pre-book only was switched off meanwhile
  // ("offer_off"), the offer cards come back without it, with a message.
  function payPrebook() {
    const offer = findOffer(progress.offers, "prebook");
    const phone = progress.phone;
    if (!offer || !phone) return;
    run(async () => {
      try {
        const shown = toShownText(prebookPayTexts(offer, progress.maskedPhone ?? ""));
        const { bookingId, bookingPass, needsCode } = await startPrebook(phone, doctorId, date, shown);
        goTo({ ...kept, step: needsCode ? "prebookCode" : "waiting", chosen: "prebook", bookingId, bookingPass });
      } catch (error) {
        if (!(error instanceof BookingProblem && error.code === "offer_off")) throw error;
        await showOffers(phone, phone === savedPhone ? getSavedPass() : null);
        setProblem("offer_off");
      }
    });
  }

  // Payment code screen (only when the server asked for a code): the right code takes the money.
  // A payment that didn't go through sends the patient back to the pay screen with the reason.
  function checkPrebook(code: string) {
    const { bookingId, bookingPass } = progress;
    run(async () => {
      try {
        const answer = await checkPrebookCode(bookingPass ?? "", bookingId ?? "", code);
        const next = { ...kept, chosen: "prebook" as const, bookingId, bookingPass };
        if (answer.status === "confirmed") goTo({ ...next, step: "done", serialNumber: answer.serialNumber, sms: false });
        else goTo({ ...next, step: "waiting" });
      } catch (error) {
        const failed = error instanceof BookingProblem && (error.code === "not_enough_balance" || error.code === "payment_failed");
        if (!failed) throw error;
        goTo({ ...kept, step: "prebookPay", chosen: "prebook" });
        setProblem(error.code);
      }
    });
  }

  // After an expired code: Plus → back to the offer cards (choosing Plus again sends a new code);
  // pre-book only's payment code → back to its pay screen
  function startAgain() {
    if (progress.step === "prebookCode") goTo({ ...kept, step: "prebookPay", chosen: "prebook" });
    else goTo({ ...kept, step: "offers" });
  }

  // "Back" inside the booking (the user's choice 16A): Plus code → offer cards → number screen;
  // pre-book only's payment code → its pay screen → offer cards; member screen → number screen. Gives false when there's no earlier screen (then the page is left).
  function stepBack(): boolean {
    if (progress.step === "plusCode" || progress.step === "prebookPay") {
      goTo({ ...kept, step: "offers" });
      return true;
    }
    if (progress.step === "prebookCode") {
      goTo({ ...kept, step: "prebookPay", chosen: "prebook" });
      return true;
    }
    if (progress.step === "offers" || progress.step === "member") {
      goTo({ step: "phone" });
      return true;
    }
    return false;
  }

  // While waiting: keep asking the server; the serial, or back to where the patient chose, with the reason
  const chosenOffer = findOffer(progress.offers, progress.chosen ?? "plus");
  const statusPass = progress.chosen === "prebook" ? (progress.bookingPass ?? null) : getSavedPass();
  useBookingStatus(progress.step === "waiting" ? (progress.bookingId ?? null) : null, statusPass, {
    onConfirmed: (answer) =>
      goTo({
        ...kept,
        step: "done",
        chosen: progress.chosen,
        bookingId: progress.bookingId,
        serialNumber: answer.serialNumber,
        payAtChamber: answer.payAtChamber ?? chosenOffer?.payAtChamber,
        sms: answer.sms ?? chosenOffer?.sms ?? true,
      }),
    onFailed: (error) => {
      const back = progress.chosen === "member" ? "member" : progress.chosen === "prebook" ? "prebookPay" : "offers";
      goTo({ ...kept, step: back, chosen: progress.chosen });
      setProblem(failedBookingProblem(error));
    },
    // Pre-book only has no sign-in: a refused booking pass is shown as a problem, not "sign in again"
    onSignedOut: () => {
      if (progress.chosen !== "prebook") return signInAgain();
      goTo({ ...kept, step: "prebookPay", chosen: "prebook" });
      setProblem("unknown");
    },
    onStillWaiting: () => setStillWaiting(true),
  });

  return {
    step: progress.step,
    maskedPhone: progress.maskedPhone ?? "",
    savedPhone,
    busy,
    problem,
    stillWaiting,
    offers: progress.offers?.offers ?? [],
    plusOffer: findOffer(progress.offers, "plus"),
    memberOffer: findOffer(progress.offers, "member"),
    prebookOffer: findOffer(progress.offers, "prebook"),
    plusUntil: progress.offers?.member?.plusUntil ?? "",
    chosen: progress.chosen,
    chosenOffer,
    serialNumber: progress.serialNumber,
    payAtChamber: progress.payAtChamber,
    sms: progress.sms ?? true,
    continueWithNumber,
    continueWithSaved,
    chooseOffer,
    checkPlus,
    bookMember,
    payPrebook,
    checkPrebook,
    startAgain,
    stepBack,
  };
}
