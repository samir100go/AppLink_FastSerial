/*
  Booking step 3: the patient checks the doctor, day, time and address, reads that the
  ৳2 booking fee counts towards the consultation fee, and taps "Pay ৳2".
*/
import { BookingMessage } from "@/components/booking/BookingMessage";
import { primaryButton, stepHint, stepTitle } from "@/components/booking/bookingStyles";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { BOOKING_FEE, type ProblemCode } from "@/lib/bookingApi";
import { formatChamberHours, formatFee } from "@/lib/days";

type ConfirmStepProps = {
  doctor: Doctor;
  dayLabel: string; // e.g. "Sat 28 Nov"
  busy: boolean;
  problem: ProblemCode | null;
  onPay: () => void;
  onPickAnotherDay: () => void;
};

// Shows the booking details, the fee explanation and the "Pay ৳2" button
export function ConfirmStep({ doctor, dayLabel, busy, problem, onPay, onPickAnotherDay }: ConfirmStepProps) {
  const bookingFee = formatFee(BOOKING_FEE);
  const restOfFee = formatFee(Math.max(doctor.fee - BOOKING_FEE, 0));

  return (
    <div className="flex flex-col gap-4">
      <h2 className={stepTitle}>{words.booking.confirmTitle}</h2>

      <div className="flex flex-col gap-1 rounded-xl border border-line-soft bg-quote px-4 py-3.5">
        <div className="text-[16px] font-semibold">{doctor.name}</div>
        <div className="text-[13px] text-muted">{doctor.specialty}</div>
        <div className="text-[14px] font-medium">
          {dayLabel} · {formatChamberHours(doctor.chamber)}
        </div>
        <div className="text-[13.5px] leading-snug text-body">{doctor.address}</div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="text-[15px] font-semibold">{words.booking.feeTitle(bookingFee)}</div>
        <p className={stepHint}>{words.booking.feeText(formatFee(doctor.fee), restOfFee)}</p>
      </div>

      {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}

      <button type="button" onClick={onPay} disabled={busy} className={primaryButton}>
        {busy ? words.booking.wait : words.booking.pay(bookingFee)}
      </button>
    </div>
  );
}
