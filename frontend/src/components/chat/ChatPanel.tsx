"use client";

/*
  FastSerial AI's chat as a column next to the doctor list (big screens, 1280 pixels and up; the user's
  choice 1A). The same conversation as the chat page (/chat). After each answer that names a kind of doctor,
  the list and the map change to FastSerial AI's choices straight away (the user's 4A); the
  "See kidney doctors" button stays, and puts the list back to those choices (e.g. after the patient
  changed filters by hand).
*/
import { useEffect, useRef } from "react";
import { ChatInput } from "@/components/chat/ChatInput";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { words } from "@/data/words";
import type { AgentAnswer, CurrentChoices } from "@/lib/agentApi";
import { useAgentChat } from "@/lib/useAgentChat";

type ChatPanelProps = {
  current: CurrentChoices; // what the list shows right now (sent with every message)
  onUseAnswer: (answer: AgentAnswer) => void; // sets the list and map to an answer's choices
};

// The chat column: title, the conversation (scrolls by itself), and the answer box at the bottom
export function ChatPanel({ current, onUseAnswer }: ChatPanelProps) {
  const chat = useAgentChat();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keeps the newest message in view (only the chat column scrolls, the list stays where it is)
  useEffect(() => {
    const box = scrollRef.current;
    box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [chat.messages.length, chat.waitingFor, chat.problem]);

  // Sends the patient's message; if the answer names a kind of doctor, the list and map follow it
  async function send() {
    const answer = await chat.send(current);
    if (answer?.doctorType) onUseAnswer(answer);
  }

  return (
    <section aria-label={words.chat.title} className="flex h-full flex-col bg-page">
      <header className="flex flex-none items-center gap-2.5 border-b border-line-soft bg-white px-4 py-3">
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand text-[14px] text-white" aria-hidden="true">
          ✦
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-[16px] leading-tight font-semibold">{words.chat.title}</h2>
          <div className="truncate text-[12.5px] text-muted">{words.chat.subtitle}</div>
        </div>
      </header>

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 py-4">
        <ChatMessages
          messages={chat.messages}
          newestAgentIndex={chat.newestAgentIndex}
          waitingFor={chat.waitingFor}
          problem={chat.problem}
          onSeeDoctors={onUseAnswer}
        />
      </div>

      {/* Made afresh when the conversation's language changes, so Voice starts in the language the patient writes in */}
      <ChatInput
        key={chat.startLanguage}
        value={chat.draft}
        onChange={chat.setDraft}
        onSend={send}
        busy={chat.waitingFor !== null}
        startLanguage={chat.startLanguage}
      />
    </section>
  );
}
