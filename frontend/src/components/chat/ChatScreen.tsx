"use client";

/*
  The FastSerial AI chat, its own full-screen page (/chat). The Home page opens it (on top of the default
  doctor list) when FastSerial AI needs more information or can't find the kind of doctor; the "AI Agent" button on the doctor list
  opens it with the list's current choices in the address (e.g. /chat?type=kidney&female=1).
  It shows the whole conversation; the patient answers by typing or Voice. Under FastSerial AI's newest
  answer, "See kidney doctors" opens the list with its latest choices, so new messages change the list.
*/
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChatBubble } from "@/components/chat/ChatBubble";
import { ChatInput } from "@/components/chat/ChatInput";
import { words } from "@/data/words";
import { AgentProblem, askAgent, type AgentAnswer, type CurrentChoices } from "@/lib/agentApi";
import { saveConversation, useConversation, type ChatMessage } from "@/lib/agentConversation";
import { cameFromInsideApp, noteInAppMove } from "@/lib/appHistory";
import { toDateText } from "@/lib/days";
import { NO_FILTERS } from "@/lib/filters";
import { DEFAULT_LIST, listAddress, readChatAddress } from "@/lib/listAddress";

const NOTHING_CHOSEN: CurrentChoices = { doctorType: null, careId: null, filters: NO_FILTERS };

// What an answer set the list to (kind of doctor, reason, filters)
function choicesOf(answer: AgentAnswer | null | undefined): CurrentChoices | null {
  return answer ? { doctorType: answer.doctorType, careId: answer.careId, filters: answer.filters } : null;
}

// The whole chat page
export function ChatScreen() {
  const router = useRouter();
  const fromList = readChatAddress(useSearchParams()); // what the list showed, if opened from the list
  const conversation = useConversation();
  const messages = conversation?.messages ?? [];
  const [draft, setDraft] = useState("");
  const [waitingFor, setWaitingFor] = useState<string | null>(null); // the patient's message while FastSerial AI answers
  const [problem, setProblem] = useState<string | null>(null);
  const [answeredHere, setAnsweredHere] = useState(false);

  const newestAgentIndex = messages.findLastIndex((message) => message.role === "agent");
  const lastPatientText = [...messages].reverse().find((message) => message.role === "patient")?.text ?? "";
  const startLanguage = lastPatientText && !/[ঀ-৿]/.test(lastPatientText) ? "en" : "bn";

  // Keeps the newest message in view
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  }, [messages.length, waitingFor, problem]);

  // Sends the patient's message to FastSerial AI and saves the answer in the conversation
  async function send() {
    const said = draft.trim();
    if (!said || waitingFor) return;
    setProblem(null);
    setWaitingFor(said);
    setDraft("");
    // The list's current choices count for the first message here (the patient may have changed filters by hand);
    // after that, FastSerial AI's own latest answer does
    const current = (answeredHere ? null : fromList) ?? choicesOf(conversation?.lastAnswer) ?? NOTHING_CHOSEN;
    const asked: ChatMessage[] = [...messages, { role: "patient", text: said }];
    try {
      const answer = await askAgent(asked, current, toDateText(new Date()));
      saveConversation({ messages: [...asked, { role: "agent", text: answer.reply, answer }], lastAnswer: answer });
      setAnsweredHere(true);
    } catch (error) {
      setProblem(words.agent.errors[error instanceof AgentProblem ? error.code : "unknown"]);
      setDraft(said); // nothing is lost: the message goes back in the box to try again
    } finally {
      setWaitingFor(null);
    }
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
        {messages.length === 0 && !waitingFor && <ChatBubble message={{ role: "agent", text: words.chat.greeting }} />}
        {messages.map((message, index) => (
          <ChatBubble key={index} message={message} onSeeDoctors={index === newestAgentIndex ? seeDoctors : undefined} />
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
      </div>

      <ChatInput value={draft} onChange={setDraft} onSend={send} busy={waitingFor !== null} startLanguage={startLanguage} />
    </main>
  );
}
