/*
  Booking step 6: "Your serial is #16", with the doctor, day, time and address,
  what's left to pay at the chamber, and a note that the same details came by SMS.
*/
import { primaryButton } from "@/components/booking/bookingStyles";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { BOOKING_FEE } from "@/lib/bookingApi";
import { formatChamberHours, formatFee } from "@/lib/days";

type DoneStepProps = {
  doctor: Doctor;
  dayLabel: string; // e.g. "Sat 28 Nov"
  serialNumber: number | undefined;
  amountPaid: number | undefined; // the booking fee the server charged
  onDone: () => void;
};

// Shows the serial number and the visit details
export function DoneStep({ doctor, dayLabel, serialNumber, amountPaid, onDone }: DoneStepProps) {
  const paid = amountPaid ?? BOOKING_FEE;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 pt-4 text-center">
        <span aria-hidden="true" className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-rising-soft text-[28px] text-rising-ink">
          ✓
        </span>
        <div className="text-[15px] text-muted">{words.booking.yourSerialIs}</div>
        <div className="text-[56px] font-semibold leading-none tracking-tight text-brand">#{serialNumber ?? "–"}</div>
      </div>

      <div className="flex flex-col gap-1 rounded-xl border border-line-soft bg-quote px-4 py-3.5">
        <div className="text-[16px] font-semibold">{doctor.name}</div>
        <div className="text-[14px] font-medium">
          {dayLabel} · {formatChamberHours(doctor.chamber)}
        </div>
        <div className="text-[13.5px] leading-snug text-body">{doctor.address}</div>
      </div>

      <p className="m-0 text-[14.5px] leading-snug">
        {words.booking.paidPart(formatFee(paid), formatFee(doctor.fee), formatFee(Math.max(doctor.fee - paid, 0)))}
      </p>
      <p className="m-0 text-[13.5px] text-muted">{words.booking.sentBySms}</p>

      <button type="button" onClick={onDone} className={primaryButton}>
        {words.booking.done}
      </button>
    </div>
  );
}
