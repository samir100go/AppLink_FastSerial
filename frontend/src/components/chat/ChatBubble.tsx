/*
  One message in the FastSerial AI chat. The patient's messages sit on the right in red.
  FastSerial AI's sit on the left: its choices as small labels (e.g. "Kidney doctor", "Tomorrow"),
  the reply, a "go to emergency if…" warning, the red "Call 999" box for emergencies, and,
  under its newest answer, a "See kidney doctors" button that opens the list.
*/
import { EmergencyBox } from "@/components/EmergencyBox";
import { words } from "@/data/words";
import type { AgentAnswer } from "@/lib/agentApi";
import type { ChatMessage } from "@/lib/agentConversation";

type ChatBubbleProps = {
  message: ChatMessage;
  onSeeDoctors?: (answer: AgentAnswer) => void; // only for FastSerial AI's newest answer
};

// FastSerial AI's choices as short labels, e.g. ["Kidney doctor", "Swelling in legs or face", "Tomorrow"]
function choiceLabels(answer: AgentAnswer): string[] {
  if (!answer.doctorType) return [];
  const { filters } = answer;
  return [
    words.search.doctorType[answer.doctorType],
    answer.careId ? words.care.reasons[answer.careId] : null,
    filters.date ? words.filters.dateOptions[filters.date] : null,
    filters.time ? words.filters.timeOptions[filters.time] : null,
    filters.distance ? words.filters.distanceOptions[filters.distance] : null,
    filters.fee ? words.filters.feeOptions[filters.fee] : null,
    filters.femaleOnly ? words.filters.femaleOnly : null,
  ].filter((label): label is string => label !== null);
}

// Shows one message (the patient's, or FastSerial AI's with everything that comes with it)
export function ChatBubble({ message, onSeeDoctors }: ChatBubbleProps) {
  if (message.role === "patient") {
    return (
      <div className="flex justify-end">
        <p className="m-0 max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-[15.5px] leading-relaxed whitespace-pre-line text-white">
          {message.text}
        </p>
      </div>
    );
  }

  const answer = message.answer;
  const labels = answer ? choiceLabels(answer) : [];
  return (
    <div className="flex max-w-[90%] flex-col gap-2">
      {answer?.emergency && <EmergencyBox message={answer.emergency.message} />}
      <div className="rounded-2xl rounded-bl-md border border-line bg-white p-3.5">
        {labels.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {labels.map((label) => (
              <span key={label} className="rounded-full bg-brand-soft px-2.5 py-1 text-[12.5px] font-medium text-brand-ink">
                {label}
              </span>
            ))}
          </div>
        )}
        <p className="m-0 text-[15.5px] leading-relaxed whitespace-pre-line">{message.text}</p>
        {answer?.warning && (
          <p className="m-0 mt-2.5 rounded-xl border border-brand-line bg-brand-soft px-3 py-2.5 text-[14px] leading-relaxed text-brand-ink">
            ⚠️ {answer.warning}
          </p>
        )}
      </div>
      {onSeeDoctors && answer?.doctorType && (
        <button
          type="button"
          onClick={() => onSeeDoctors(answer)}
          className="flex min-h-11 items-center gap-2 self-start rounded-xl bg-brand px-4 text-[15px] font-semibold text-white active:bg-brand-dark"
        >
          {words.chat.seeDoctors(answer.doctorType)}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
