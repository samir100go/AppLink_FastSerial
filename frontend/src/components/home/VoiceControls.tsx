"use client";

/*
  The Voice button and its বাংলা / English switch, under the Home page's search box.
  While listening, the button turns red-tinted and says "Listening… tap to stop".
  Hidden on phones and browsers that can't do voice typing.
*/
import { words } from "@/data/words";
import type { VoiceLanguage, VoiceProblem } from "@/lib/useVoiceInput";

type VoiceControlsProps = {
  supported: boolean;
  listening: boolean;
  problem: VoiceProblem | null;
  language: VoiceLanguage;
  onLanguageChange: (language: VoiceLanguage) => void;
  onStart: () => void;
  onStop: () => void;
};

const LANGUAGES: VoiceLanguage[] = ["bn", "en"];

// Shows the Voice button, the language switch, and a short message if voice didn't work
export function VoiceControls({ supported, listening, problem, language, onLanguageChange, onStart, onStop }: VoiceControlsProps) {
  if (!supported) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        {listening ? (
          <button
            type="button"
            onClick={onStop}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-brand bg-brand-soft px-3.5 text-[15px] font-medium text-brand-ink"
          >
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand" aria-hidden="true" />
            {words.voice.listening}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onStart}
              className="flex min-h-11 flex-none items-center gap-2 rounded-xl border border-line bg-white px-3 text-[15px] font-medium active:border-muted"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0" />
                <line x1="12" y1="18" x2="12" y2="21" />
              </svg>
              {words.voice.start}
            </button>
            <div role="group" aria-label={words.voice.languageLabel} className="flex flex-none rounded-xl border border-line bg-white p-0.5">
              {LANGUAGES.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === language}
                  aria-label={words.voice.languageNames[option]}
                  onClick={() => onLanguageChange(option)}
                  className={`min-h-9 rounded-[10px] px-2.5 text-[13px] ${
                    option === language ? "bg-ink font-semibold text-white" : "text-muted"
                  }`}
                >
                  {words.voice.languages[option]}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {problem && <p className="m-0 text-[13px] text-brand-ink">{words.voice.problems[problem]}</p>}
    </div>
  );
}
