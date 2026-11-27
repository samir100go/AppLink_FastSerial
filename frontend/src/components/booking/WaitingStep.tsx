/*
  Booking step 5: a spinning circle while Banglalink confirms the payment.
  After a minute it also explains that the serial will come by SMS.
*/
import { words } from "@/data/words";

// Shows the spinner, and the "still waiting" note after a minute
export function WaitingStep({ stillWaiting }: { stillWaiting: boolean }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-10 text-center">
      <span aria-hidden="true" className="h-12 w-12 animate-spin rounded-full border-4 border-brand-soft border-t-brand" />
      <div className="text-[17px] font-semibold">{words.booking.waitingTitle}</div>
      {stillWaiting && <p className="m-0 max-w-[300px] text-[14px] leading-snug text-muted">{words.booking.stillWaiting}</p>}
    </div>
  );
}
