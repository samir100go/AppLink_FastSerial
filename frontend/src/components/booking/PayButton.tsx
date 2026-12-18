/*
  The big red button on the booking screens, with an optional second line inside it in smaller text
  (today's testing charge, e.g. "(For testing: Applink charges ৳1.39 a day; Plus stops after 1 day)")
  and "Pay ৳X at the chamber" under it. Used on the offer cards, the Plus code screen and the member screen.
*/
import { primaryButton } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";

type PayButtonProps = {
  text: string; // e.g. "Start Plus & book · ৳97.30"
  note?: string | null; // the smaller second line, or nothing
  atChamber: string; // e.g. "Pay ৳803 at the chamber"
  busy: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
};

// Shows the button (with "Please wait…" while busy) and the chamber line under it
export function PayButton({ text, note, atChamber, busy, disabled = false, type = "button", onClick }: PayButtonProps) {
  return (
    <div className="flex flex-col gap-2">
      <button
        type={type}
        onClick={onClick}
        disabled={busy || disabled}
        className={`${primaryButton} flex flex-col items-center justify-center gap-0.5 px-3 py-2.5`}
      >
        <span>{busy ? words.booking.wait : text}</span>
        {note && !busy && <span className="text-[12.5px] font-medium leading-snug opacity-90">{note}</span>}
      </button>
      <p className="m-0 text-center text-[13.5px] text-muted">{atChamber}</p>
    </div>
  );
}
