/*
  The FastSerial AI conversation as a list of messages: a greeting when there's no conversation yet,
  every message, the patient's message being answered with "FastSerial AI is typing…", and a problem
  message if FastSerial AI couldn't answer. Used by the chat page and the chat column next to the list.
*/
import { ChatBubble } from "@/components/chat/ChatBubble";
import { words } from "@/data/words";
import type { AgentAnswer } from "@/lib/agentApi";
import type { ChatMessage } from "@/lib/agentConversation";

type ChatMessagesProps = {
  messages: ChatMessage[];
  newestAgentIndex: number; // FastSerial AI's newest answer gets the "See kidney doctors" button
  waitingFor: string | null; // the patient's message while FastSerial AI answers
  problem: string | null;
  onSeeDoctors: (answer: AgentAnswer) => void;
};

// Shows the whole conversation
export function ChatMessages({ messages, newestAgentIndex, waitingFor, problem, onSeeDoctors }: ChatMessagesProps) {
  return (
    <>
      {messages.length === 0 && !waitingFor && <ChatBubble message={{ role: "agent", text: words.chat.greeting }} />}
      {messages.map((message, index) => (
        <ChatBubble key={index} message={message} onSeeDoctors={index === newestAgentIndex ? onSeeDoctors : undefined} />
      ))}
      {waitingFor && (
        <>
          <ChatBubble message={{ role: "patient", text: waitingFor }} />
          <div role="status" className="flex items-center gap-2 px-1 text-[14px] text-muted">
            <span className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-brand-line border-t-brand" aria-hidden="true" />
            <span>
              <span className="font-semibold text-brand">{words.chat.title}</span> {words.chat.typing}
            </span>
          </div>
        </>
      )}
      {problem && (
        <p role="alert" className="m-0 px-1 text-[14px] text-brand-ink">
          {problem}
        </p>
      )}
    </>
  );
}
