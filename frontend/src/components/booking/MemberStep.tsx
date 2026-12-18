/*
  Booking: the FastSerial Plus member screen (two-offer booking, step 3). A member's next serials are
  ৳14 ahead (save ৳50), with the SMS features: "You have FastSerial Plus until 2 Jan",
  "This serial: ৳14 ahead, save ৳50 · SMS features on", "Book for ৳13.90", "Pay ৳X at the chamber".
  Every amount comes from the server's "member" offer.
*/
import { BookingMessage } from "@/components/booking/BookingMessage";
import { PayButton } from "@/components/booking/PayButton";
import { stepTitle } from "@/components/booking/bookingStyles";
import type { Offer, ProblemCode } from "@/lib/bookingApi";
import { memberTexts } from "@/lib/offerTexts";

type MemberStepProps = {
  offer: Offer; // the "member" offer
  plusUntil: string; // when the member's Plus ends (from the server)
  busy: boolean;
  problem: ProblemCode | null;
  onBook: () => void;
  onPickAnotherDay: () => void;
};

// Shows the member's Plus, this serial's price and saving, and "Book for ৳13.90"
export function MemberStep({ offer, plusUntil, busy, problem, onBook, onPickAnotherDay }: MemberStepProps) {
  const texts = memberTexts(offer, plusUntil);
  const [until, thisSerial] = texts.lines;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-4">
        <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-brand-soft text-[18px] text-brand">
          ★
        </span>
        <div className="flex flex-col gap-1">
          <h2 className={stepTitle}>{until}</h2>
          <p className="m-0 text-[14.5px] leading-snug text-body">{thisSerial}</p>
        </div>
      </div>

      {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}

      <PayButton text={texts.button} note={texts.buttonNote} atChamber={texts.atChamber} busy={busy} onClick={onBook} />
    </div>
  );
}
