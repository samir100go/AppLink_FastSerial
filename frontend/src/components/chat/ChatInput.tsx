"use client";

/*
  The answer box at the bottom of the FastSerial AI chat: type a message (Enter sends) or use
  Voice (same as the Home page: stays on until tapped, 3 minutes at most, বাংলা / EN), then Send.
*/
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { VoiceControls } from "@/components/home/VoiceControls";
import { words } from "@/data/words";
import { MAX_LETTERS } from "@/lib/agentApi";
import { useVoiceInput, type VoiceLanguage } from "@/lib/useVoiceInput";

type ChatInputProps = {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy: boolean; // true while FastSerial AI is answering (Send waits)
  startLanguage: VoiceLanguage; // Voice starts in the language the patient has been using
};

// Makes the box as tall as its text (up to a few lines, then it scrolls)
function fitToText(box: HTMLTextAreaElement) {
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight}px`;
}

// The answer box, Send button and Voice
export function ChatInput({ value, onChange, onSend, busy, startLanguage }: ChatInputProps) {
  const [language, setLanguage] = useState<VoiceLanguage>(startLanguage);
  const voice = useVoiceInput();
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // The box grows with the text
  useLayoutEffect(() => {
    if (boxRef.current) fitToText(boxRef.current);
  }, [value]);

  // … and fits again when its width changes: the chat column is still very narrow for a moment while the
  // doctor list opens on a computer (which left the empty box far too tall), and the window can be resized
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let lastWidth = 0;
    const watcher = new ResizeObserver(() => {
      if (box.offsetWidth === lastWidth) return;
      lastWidth = box.offsetWidth;
      fitToText(box);
    });
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  // Send: stops the microphone first, so the last words are included
  function send(event?: FormEvent) {
    event?.preventDefault();
    voice.stop();
    if (!busy && value.trim()) onSend();
  }

  // Enter sends (Shift+Enter adds a new line); ignored while a Bangla keyboard is still putting a letter together
  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <form
      onSubmit={send}
      className="sticky bottom-0 z-20 border-t border-line-soft bg-white px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end gap-2">
        <textarea
          ref={boxRef}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKey}
          readOnly={voice.listening}
          maxLength={MAX_LETTERS}
          enterKeyHint="send"
          placeholder={words.chat.placeholder}
          aria-label={words.chat.messageLabel}
          className="max-h-32 min-h-11 flex-1 resize-none overflow-y-auto rounded-xl border border-line px-3.5 py-2.5 text-[16px] leading-normal outline-none placeholder:text-faint focus:border-muted"
        />
        <button
          type="submit"
          disabled={busy}
          aria-label={words.chat.send}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-brand text-white active:bg-brand-dark disabled:opacity-50"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      {voice.supported && (
        <div className="mt-2">
          <VoiceControls
            supported={voice.supported}
            listening={voice.listening}
            problem={voice.problem}
            language={language}
            onLanguageChange={setLanguage}
            onStart={() => voice.start(value, language, onChange)}
            onStop={voice.stop}
          />
        </div>
      )}
    </form>
  );
}
