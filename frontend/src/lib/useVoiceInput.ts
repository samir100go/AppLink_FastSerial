/*
  Voice typing with the phone's own speech-to-text (free, built into Chrome, Safari and most
  Android phones): the words appear in the box while the patient speaks, in Bangla or English.
  The microphone stays on until the patient taps "Listening… tap to stop" (or Search), or for
  3 minutes at most: the browser switches itself off after a pause, so we quietly start it again.
  On phones or browsers without it, `supported` is false and the Voice button is hidden.
*/
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export type VoiceLanguage = "bn" | "en";
export type VoiceProblem = "noMic" | "failed";

// The language codes the phone's speech-to-text understands
const LANGUAGE_CODES: Record<VoiceLanguage, string> = { bn: "bn-BD", en: "en-US" };

// A short description of the browser's speech-to-text tool (TypeScript doesn't describe it)
type Recognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognizerMaker = new () => Recognizer;

// Finds the browser's speech-to-text tool, or null if this phone or browser doesn't have one
function findRecognizer(): RecognizerMaker | null {
  const browser = window as unknown as { SpeechRecognition?: RecognizerMaker; webkitSpeechRecognition?: RecognizerMaker };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

// Nothing to listen for: whether the browser can do voice never changes
function subscribe() {
  return () => {};
}

// The longest the microphone stays on in one go; then it switches itself off and keeps the words (user's choice: 3 minutes)
const MAX_LISTENING_MS = 3 * 60 * 1000;
// If the speech-to-text keeps stopping almost at once (e.g. no internet), give up after this many tries in a row
const MAX_QUICK_STOPS = 5;
const QUICK_STOP_MS = 1000;

// One listening session, from tapping Voice until the patient taps stop (it can span several rounds,
// because the browser's speech-to-text switches itself off after a pause and we quietly start it again)
type Session = {
  wanted: boolean; // true until the patient taps stop, time runs out, or something goes wrong
  heard: string; // the box text from before, plus every word from the finished rounds
  latest: string; // the box text right now (including the round in progress)
  language: VoiceLanguage;
  onText: (text: string) => void; // sends the box's new text to the screen
  onFinish: (problem: VoiceProblem | null) => void; // tells the screen listening has ended
  recognizer: Recognizer | null;
  quickStops: number;
  timeLimit: ReturnType<typeof setTimeout> | null;
};

// Ends a session: the words stay in the box, the button goes back to "Voice"
function endSession(session: Session, problem: VoiceProblem | null = null) {
  session.wanted = false;
  if (session.timeLimit) clearTimeout(session.timeLimit);
  session.onFinish(problem);
}

// Starts one round of listening; when the browser stops it by itself, the next round starts straight away
function listenRound(session: Session, firstRound: boolean) {
  const Maker = findRecognizer();
  if (!Maker) return endSession(session, "failed");

  const recognizer = new Maker();
  recognizer.lang = LANGUAGE_CODES[session.language];
  recognizer.interimResults = true; // show words while they're being spoken
  // Android's Chrome repeats words when it keeps listening, so there each round ends at a pause (and restarts)
  recognizer.continuous = !/android/i.test(navigator.userAgent);
  session.recognizer = recognizer;
  const roundStart = Date.now();

  recognizer.onresult = (event) => {
    let spoken = "";
    for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript;
    session.latest = [session.heard, spoken.trim()].filter(Boolean).join(" ");
    session.onText(session.latest);
  };
  recognizer.onerror = (event) => {
    // "No speech" (a long silence) and our own stop are normal: the next round carries on, or the session ends
    if (event.error === "no-speech" || event.error === "aborted") return;
    endSession(session, event.error === "not-allowed" || event.error === "service-not-allowed" ? "noMic" : "failed");
  };
  recognizer.onend = () => {
    session.heard = session.latest; // keep this round's words
    if (!session.wanted) return endSession(session);
    session.quickStops = Date.now() - roundStart < QUICK_STOP_MS ? session.quickStops + 1 : 0;
    if (session.quickStops >= MAX_QUICK_STOPS) return endSession(session, "failed");
    listenRound(session, false);
  };

  try {
    recognizer.start();
  } catch {
    // The very first round failing means voice doesn't work here; a later one just ends quietly, keeping the words
    endSession(session, firstRound ? "failed" : null);
  }
}

// Voice typing: `start` listens and keeps sending the box's new text until `stop` (or 3 minutes)
export function useVoiceInput() {
  const supported = useSyncExternalStore(subscribe, () => findRecognizer() !== null, () => false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const sessionRef = useRef<Session | null>(null);

  // Switches the microphone off if the screen closes while it's on
  useEffect(
    () => () => {
      const session = sessionRef.current;
      if (!session) return;
      sessionRef.current = null;
      session.wanted = false;
      if (session.timeLimit) clearTimeout(session.timeLimit);
      session.recognizer?.abort();
    },
    [],
  );

  // Starts listening; the spoken words are added after the text already in the box (`startText`)
  function start(startText: string, language: VoiceLanguage, onText: (text: string) => void) {
    const previous = sessionRef.current;
    if (previous) {
      previous.wanted = false;
      previous.recognizer?.abort();
    }
    const text = startText.trim();
    const session: Session = {
      wanted: true,
      heard: text,
      latest: text,
      language,
      onText,
      // Only the current session may change the button (an old, replaced one is ignored)
      onFinish: (endProblem) => {
        if (sessionRef.current !== session) return;
        sessionRef.current = null;
        setListening(false);
        if (endProblem) setProblem(endProblem);
      },
      recognizer: null,
      quickStops: 0,
      timeLimit: null,
    };
    // Safety limit: switch the microphone off after 3 minutes, keeping the words
    session.timeLimit = setTimeout(() => {
      session.wanted = false;
      session.recognizer?.stop();
    }, MAX_LISTENING_MS);

    sessionRef.current = session;
    setProblem(null);
    setListening(true);
    listenRound(session, true);
  }

  // Stops listening (the last words arrive, then the session ends; the words stay in the box)
  function stop() {
    const session = sessionRef.current;
    if (!session) return;
    session.wanted = false;
    session.recognizer?.stop();
  }

  return { supported, listening, problem, start, stop };
}
