/*
  The red "This could be an emergency" box with a "Call 999" button that dials straight away.
  Shown when FastSerial AI hears danger signs (e.g. chest pain with sweating): at the top of the
  doctor list and above FastSerial AI's answer in the chat.
*/
import { words } from "@/data/words";

type EmergencyBoxProps = {
  message: string; // FastSerial AI's emergency message, in the patient's language
};

// The red emergency box
export function EmergencyBox({ message }: EmergencyBoxProps) {
  return (
    <div role="alert" className="rounded-2xl border border-danger-line bg-danger-soft p-4">
      <div className="flex items-center gap-2 text-[16px] font-semibold text-danger">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3 2 20h20L12 3Z" />
          <path d="M12 10v4M12 17h.01" />
        </svg>
        {words.emergency.title}
      </div>
      <p className="m-0 mt-1.5 text-[15px] leading-relaxed whitespace-pre-line text-ink">{message}</p>
      <a
        href="tel:999"
        className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full bg-danger text-[16px] font-semibold text-white active:opacity-90"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
        </svg>
        {words.emergency.call}
      </a>
    </div>
  );
}
