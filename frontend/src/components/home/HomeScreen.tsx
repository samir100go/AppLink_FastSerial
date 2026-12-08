"use client";

/*
  The Home page (the first page): the FastSerial title, a box where the patient describes their
  problem (typing, or Voice in Bangla or English), and Search. FastSerial AI reads it and picks the
  kind of doctor, the reason and the filters, then the doctor list opens already set that way.
  If FastSerial AI needs more information (or it's a kind of doctor we don't have yet), the
  FastSerial AI chat opens instead (/chat), on top of the default doctor list, so the patient can
  answer there and "back" leads to a doctor list rather than Home.
  "Or browse" links open the plain list of heart, skin or kidney doctors, and "Browse doctors list"
  opens the patient's last list (the one FastSerial AI set), or the default list if they haven't searched yet.
*/
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { VoiceControls } from "@/components/home/VoiceControls";
import { DOCTOR_TYPES } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { AgentProblem, MAX_LETTERS, askAgent, type AgentMessage } from "@/lib/agentApi";
import { problemDescription, saveConversation, useConversation } from "@/lib/agentConversation";
import { noteChatOverList, noteInAppMove } from "@/lib/appHistory";
import { toDateText } from "@/lib/days";
import { NO_FILTERS } from "@/lib/filters";
import { DEFAULT_LIST, browseAddress, listAddress } from "@/lib/listAddress";
import { useVoiceInput, type VoiceLanguage } from "@/lib/useVoiceInput";

// What shows under the search box: a hint ("tell us what's wrong first") or a problem
type Notice = { kind: "hint" | "problem"; text: string } | null;

// The magnifying glass icon
function SearchIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <line x1="15.5" y1="15.5" x2="20.5" y2="20.5" />
    </svg>
  );
}

// The whole Home page
export function HomeScreen() {
  const router = useRouter();
  const conversation = useConversation();
  // What's in the box: null until the patient types, so the box starts with their last search (if any)
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? problemDescription(conversation) ?? "";
  // "Browse doctors list": the list FastSerial AI set last (with its filters), or the default list
  const lastPick = conversation?.lastAnswer;
  const lastListAddress = lastPick?.doctorType
    ? listAddress({ doctorType: lastPick.doctorType, careId: lastPick.careId, filters: lastPick.filters })
    : DEFAULT_LIST;
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [language, setLanguage] = useState<VoiceLanguage>("bn");
  const voice = useVoiceInput();
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // Makes the box grow with the text, so a long description stays readable
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [text]);

  // Search: sends the description to FastSerial AI, saves the conversation, and opens the doctor list
  // (or the chat, if FastSerial AI needs more information)
  async function search(event?: FormEvent) {
    event?.preventDefault();
    if (asking) return;
    voice.stop();
    const description = text.trim();
    if (!description) {
      setNotice({ kind: "hint", text: words.home.emptyHint });
      return;
    }

    setNotice(null);
    setAsking(true);
    const messages: AgentMessage[] = [{ role: "patient", text: description }];
    try {
      const nothingChosen = { doctorType: null, careId: null, filters: NO_FILTERS };
      const answer = await askAgent(messages, nothingChosen, toDateText(new Date()));
      saveConversation({ messages: [...messages, { role: "agent", text: answer.reply, answer }], lastAnswer: answer });
      noteInAppMove();
      if (answer.doctorType) {
        router.push(listAddress({ doctorType: answer.doctorType, careId: answer.careId, filters: answer.filters }));
      } else {
        // FastSerial AI needs more information: open the default doctor list, which opens the chat on top,
        // so going back from the chat lands on a doctor list, not on Home (the user's choice)
        noteChatOverList();
        router.push(DEFAULT_LIST);
      }
    } catch (problem) {
      setNotice({ kind: "problem", text: words.agent.errors[problem instanceof AgentProblem ? problem.code : "unknown"] });
    } finally {
      setAsking(false);
    }
  }

  // Enter searches (Shift+Enter adds a new line); ignored while a Bangla keyboard is still putting a letter together
  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void search();
    }
  }

  // Typing: keeps the new text, and hides the "tell us first" hint
  function handleTyping(value: string) {
    setDraft(value);
    if (notice?.kind === "hint") setNotice(null);
  }

  return (
    <main className="flex min-h-dvh flex-col items-center bg-[radial-gradient(ellipse_90%_45%_at_50%_0%,oklch(0.965_0.025_35),var(--color-page)_70%)] px-4 pt-[14vh] pb-16">
      <h1 className="m-0 text-center text-[56px] leading-[0.95] font-semibold tracking-[-0.045em] text-brand">{words.appName}</h1>

      <form onSubmit={search} className="mt-9 w-full rounded-2xl border border-line bg-white p-4 shadow-[0_2px_10px_rgba(29,31,30,0.06)]">
        <div className="flex items-start gap-3">
          <span className="mt-1 flex-none text-ink">
            <SearchIcon size={20} />
          </span>
          <textarea
            ref={boxRef}
            rows={2}
            value={text}
            onChange={(event) => handleTyping(event.target.value)}
            onKeyDown={handleKey}
            readOnly={voice.listening}
            maxLength={MAX_LETTERS}
            enterKeyHint="search"
            placeholder={words.home.placeholder}
            aria-label={words.home.label}
            className="min-h-14 w-full flex-1 resize-none overflow-hidden border-0 bg-transparent p-0 text-[18px] leading-normal outline-none placeholder:text-faint"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <VoiceControls
            supported={voice.supported}
            listening={voice.listening}
            problem={voice.problem}
            language={language}
            onLanguageChange={setLanguage}
            onStart={() => voice.start(text, language, handleTyping)}
            onStop={voice.stop}
          />
          <button
            type="submit"
            disabled={asking}
            className="ml-auto flex min-h-11 flex-none items-center gap-2 rounded-full bg-brand px-4 text-[15px] font-semibold text-white active:bg-brand-dark disabled:opacity-60"
          >
            <SearchIcon size={17} />
            {words.home.search}
          </button>
        </div>
      </form>

      {asking && (
        <div role="status" className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[14px] text-muted">
          <span className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-brand-line border-t-brand" aria-hidden="true" />
          <span>
            <span className="font-semibold text-brand">{words.home.thinkingName}</span> {words.home.thinking}
          </span>
        </div>
      )}

      {notice && !asking && (
        <p role="alert" className="m-0 mt-3 w-full px-1 text-[14px] text-brand-ink">
          {notice.text}
        </p>
      )}

      <nav className="mt-8 flex flex-wrap items-center justify-center gap-2 text-[14px]">
        <span className="text-muted">{words.home.browse}</span>
        {DOCTOR_TYPES.map((doctorType) => (
          <Link
            key={doctorType}
            href={browseAddress(doctorType)}
            onClick={noteInAppMove}
            className="rounded-full border border-line bg-white px-3.5 py-2 font-medium active:border-muted"
          >
            {words.home.browseTypes[doctorType]}
          </Link>
        ))}
      </nav>

      <Link
        href={lastListAddress}
        onClick={noteInAppMove}
        className="mt-5 flex min-h-12 items-center gap-2 rounded-full border border-line bg-white px-6 text-[15px] font-semibold text-brand active:border-muted"
      >
        {words.home.browseList}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Link>
    </main>
  );
}
