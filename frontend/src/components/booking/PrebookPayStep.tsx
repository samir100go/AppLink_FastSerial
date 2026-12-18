/*
  Booking: the pre-book only pay screen (two-offer booking, step 4, the user's 15A). No sign-in, so it
  names the number that will be charged: "Pre-book only", "৳13.90 from the Banglalink balance of
  019•••••678", "No SMS with pre-book only: your serial shows on the next screen.", the button
  "Pay ৳13.90 & book" with its testing line, and "Pay ৳936 at the chamber". Amounts from the server.
*/
import { BookingMessage } from "@/components/booking/BookingMessage";
import { PayButton } from "@/components/booking/PayButton";
import { stepTitle } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { Offer, ProblemCode } from "@/lib/bookingApi";
import { prebookPayTexts } from "@/lib/offerTexts";

type PrebookPayStepProps = {
  offer: Offer; // the "prebook" offer
  maskedPhone: string; // e.g. "019•••••678"
  busy: boolean;
  problem: ProblemCode | null;
  onPay: () => void;
  onPickAnotherDay: () => void;
};

// Shows who pays what, the no-SMS note, any problem, and "Pay ৳13.90 & book"
export function PrebookPayStep({ offer, maskedPhone, busy, problem, onPay, onPickAnotherDay }: PrebookPayStepProps) {
  const texts = prebookPayTexts(offer, maskedPhone);
  const [whoPays, noSms] = texts.lines;

  return (
    <div className="flex flex-col gap-4">
      <h2 className={stepTitle}>{words.booking.offerName.prebook}</h2>
      <div className="flex flex-col gap-2">
        <p className="m-0 text-[15px] font-semibold leading-snug">{whoPays}</p>
        <p className="m-0 text-[14px] leading-snug text-muted">{noSms}</p>
      </div>

      {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}

      <PayButton text={texts.button} note={texts.buttonNote} atChamber={texts.atChamber} busy={busy} onClick={onPay} />
    </div>
  );
}
