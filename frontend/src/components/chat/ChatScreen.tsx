"use client";

/*
  The FastSerial AI chat, its own full-screen page (/chat). The Home page opens it (on top of the default
  doctor list) when FastSerial AI needs more information or can't find the kind of doctor; the "AI Agent" button on the doctor list
  opens it with the list's current choices in the address (e.g. /chat?type=kidney&female=1).
  It shows the whole conversation; the patient answers by typing or Voice. Under FastSerial AI's newest
  answer, "See kidney doctors" opens the list with its latest choices, so new messages change the list.
  (On big screens the same conversation is also a column next to the list: components/chat/ChatPanel.tsx.)
*/
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChatInput } from "@/components/chat/ChatInput";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { words } from "@/data/words";
import type { AgentAnswer, CurrentChoices } from "@/lib/agentApi";
import { cameFromInsideApp, noteInAppMove } from "@/lib/appHistory";
import { NO_FILTERS } from "@/lib/filters";
import { DEFAULT_LIST, listAddress, readChatAddress } from "@/lib/listAddress";
import { useAgentChat } from "@/lib/useAgentChat";

const NOTHING_CHOSEN: CurrentChoices = { doctorType: null, careId: null, filters: NO_FILTERS };

// What an answer set the list to (kind of doctor, reason, filters)
function choicesOf(answer: AgentAnswer | null | undefined): CurrentChoices | null {
  return answer ? { doctorType: answer.doctorType, careId: answer.careId, filters: answer.filters } : null;
}

// The whole chat page
export function ChatScreen() {
  const router = useRouter();
  const fromList = readChatAddress(useSearchParams()); // what the list showed, if opened from the list
  const chat = useAgentChat();
  const conversation = chat.conversation;
  const [answeredHere, setAnsweredHere] = useState(false);

  // Keeps the newest message in view
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  }, [chat.messages.length, chat.waitingFor, chat.problem]);

  // Sends the patient's message to FastSerial AI and saves the answer in the conversation.
  // The list's current choices count for the first message here (the patient may have changed filters by hand);
  // after that, FastSerial AI's own latest answer does
  async function send() {
    const current = (answeredHere ? null : fromList) ?? choicesOf(conversation?.lastAnswer) ?? NOTHING_CHOSEN;
    if (await chat.send(current)) setAnsweredHere(true);
  }

  // "See kidney doctors": opens the doctor list set to FastSerial AI's latest choices
  function seeDoctors(answer: AgentAnswer) {
    if (!answer.doctorType) return;
    noteInAppMove();
    router.push(listAddress({ doctorType: answer.doctorType, careId: answer.careId, filters: answer.filters }));
  }

  // Back arrow: always to a doctor list, never Home (the user's choice).
  // Opened from Home: the list FastSerial AI picked last (or the default list underneath, if it hasn't picked yet).
  // Opened from the list: back to that list as it was. Opened from a link: the best list we know.
  function goBack() {
    const aiPick = conversation?.lastAnswer;
    if (!fromList && aiPick?.doctorType) {
      noteInAppMove();
      router.replace(listAddress({ doctorType: aiPick.doctorType, careId: aiPick.careId, filters: aiPick.filters }));
    } else if (cameFromInsideApp()) {
      router.back();
    } else {
      router.push(fromList ? listAddress(fromList) : DEFAULT_LIST);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-page">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line-soft bg-white px-2 py-2.5">
        <button
          type="button"
          onClick={goBack}
          aria-label={words.chat.back}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-ink active:bg-quote"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand text-[14px] text-white" aria-hidden="true">
          ✦
        </span>
        <div className="min-w-0">
          <h1 className="m-0 text-[16px] leading-tight font-semibold">{words.chat.title}</h1>
          <div className="truncate text-[12.5px] text-muted">{words.chat.subtitle}</div>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-3 px-3 py-4">
        <ChatMessages
          messages={chat.messages}
          newestAgentIndex={chat.newestAgentIndex}
          waitingFor={chat.waitingFor}
          problem={chat.problem}
          onSeeDoctors={seeDoctors}
        />
      </div>

      <ChatInput value={chat.draft} onChange={chat.setDraft} onSend={send} busy={chat.waitingFor !== null} startLanguage={chat.startLanguage} />
    </main>
  );
}
