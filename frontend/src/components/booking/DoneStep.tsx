/*
  Booking, the last screen: "Your serial is #16" (the doctor, day, time and address are on top of every
  booking screen, see BookingScreen.tsx), "You pre-booked for ৳97 and saved ৳100. Pay ৳803 at the chamber." (amounts from the server),
  and a note that the same details came by SMS (FastSerial Plus and Plus members), or, for
  pre-book only (no SMS), "No SMS with pre-book only: take a screenshot.".
*/
import { primaryButton } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { Offer } from "@/lib/bookingApi";
import { formatFee } from "@/lib/days";

type DoneStepProps = {
  serialNumber: number | undefined;
  offer: Offer | undefined; // the offer that was booked (for "pre-booked for ৳97 and saved ৳100")
  payAtChamber: number | undefined; // from the server
  sms: boolean; // whether the serial was also sent by SMS
  onDone: () => void;
};

// Shows the serial number and what was paid
export function DoneStep({ serialNumber, offer, payAtChamber, sms, onDone }: DoneStepProps) {
  const rest = payAtChamber ?? offer?.payAtChamber;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 pt-4 text-center">
        <span aria-hidden="true" className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-rising-soft text-[28px] text-rising-ink">
          ✓
        </span>
        <div className="text-[15px] text-muted">{words.booking.yourSerialIs}</div>
        <div className="text-[56px] font-semibold leading-none tracking-tight text-brand">#{serialNumber ?? "–"}</div>
      </div>

      {offer && rest !== undefined && (
        <p className="m-0 text-[14.5px] leading-snug">
          {words.booking.prebookedLine(formatFee(offer.shownPrice), formatFee(offer.discount), formatFee(rest))}
        </p>
      )}
      {sms ? (
        <p className="m-0 text-[13.5px] text-muted">{words.booking.sentBySms}</p>
      ) : (
        <p className="m-0 rounded-xl bg-brand-soft px-3.5 py-3 text-[14px] font-medium leading-snug text-brand-ink">{words.booking.screenshotTip}</p>
      )}

      <button type="button" onClick={onDone} className={primaryButton}>
        {words.booking.done}
      </button>
    </div>
  );
}
