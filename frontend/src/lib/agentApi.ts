/*
  Talks to FastSerial AI (the agent): sends the conversation so far plus what the doctor list
  shows right now, and gets back a reply and new choices for the list (kind of doctor, reason, filters).
  FastSerial AI runs as a Supabase function in Singapore (built by the Backend window; OpenAI
  refuses our Azure server's region, Hong Kong). Its address is built from the Supabase address
  the website already has (NEXT_PUBLIC_SUPABASE_URL), so nothing extra is needed on Vercel.
  No key is sent: the function only accepts calls from our website and limits how many each visitor makes.
*/
import { DOCTOR_TYPES, type CareId, type DoctorType } from "@/data/doctorTypes";
import { cleanFilters, pickAllowed, type Filters } from "@/lib/filters";
import { careIdFor } from "@/lib/listAddress";

// One message in the conversation, from the patient or from FastSerial AI
export type AgentMessage = { role: "patient" | "agent"; text: string };

// What the doctor list shows right now (sent with every message, since the patient may change filters by hand)
export type CurrentChoices = {
  doctorType: DoctorType | null;
  careId: CareId | null;
  filters: Filters;
};

// FastSerial AI's answer (the shape agreed with the Backend window)
export type AgentAnswer = {
  reply: string; // in the patient's language
  warning: string | null; // "go to emergency at once if…", or null
  emergency: { message: string } | null; // danger signs right now → red "Call 999" box
  doctorType: DoctorType | null; // the kind of doctor to show, or null if unclear
  otherSpecialty: string | null; // a kind of doctor FastSerial doesn't have yet (e.g. an eye specialist)
  careId: CareId | null; // the "What brings you in?" reason
  filters: Filters; // the complete set of filters after this message
  picks: { doctorId: string; why: string }[] | null; // for later: best doctors picked from reviews
};

// The problems the screens can explain (words.agent.errors)
export type AgentProblemCode = "too_many_tries" | "no_connection" | "unknown";

// A problem reaching FastSerial AI, with its short code
export class AgentProblem extends Error {
  constructor(public code: AgentProblemCode) {
    super(code);
  }
}

// Limits agreed with the Backend window, so requests stay small
export const MAX_MESSAGES = 20;
export const MAX_LETTERS = 1000;

// How long to wait for an answer before giving up (it usually takes about 2 s, 4–5 s after a quiet spell)
const ANSWER_TIMEOUT_MS = 25_000;

// FastSerial AI's address: the Supabase function, kept in Singapore (where OpenAI works)
function agentAddress(): string {
  const supabase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${supabase}/functions/v1/agent-message?forceFunctionRegion=ap-southeast-1`;
}

// Checks FastSerial AI's answer, so a strange or broken answer can't break the screens
function cleanAnswer(raw: unknown): AgentAnswer {
  const answer = (raw ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
  const doctorType = pickAllowed(answer.doctorType, DOCTOR_TYPES);
  const emergency = answer.emergency as { message?: unknown } | null | undefined;
  const picks = Array.isArray(answer.picks)
    ? (answer.picks as { doctorId?: unknown; why?: unknown }[])
        .filter((pick) => typeof pick?.doctorId === "string" && typeof pick?.why === "string")
        .map((pick) => ({ doctorId: pick.doctorId as string, why: pick.why as string }))
    : null;

  const reply = text(answer.reply);
  if (!reply) throw new AgentProblem("unknown");
  return {
    reply,
    warning: text(answer.warning),
    emergency: text(emergency?.message) ? { message: text(emergency?.message) as string } : null,
    doctorType,
    otherSpecialty: text(answer.otherSpecialty),
    careId: doctorType ? careIdFor(doctorType, answer.careId) : null,
    filters: cleanFilters(answer.filters as Record<string, unknown> | null),
    picks,
  };
}

// Sends the conversation to FastSerial AI and gives back its raw answer
async function askServer(body: object): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(agentAddress(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    });
  } catch (problem) {
    // No answer in time counts as "can't answer right now"; no network at all as "no connection"
    throw new AgentProblem(problem instanceof DOMException && problem.name === "TimeoutError" ? "unknown" : "no_connection");
  }
  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new AgentProblem(answer?.error === "too_many_tries" ? "too_many_tries" : "unknown");
  return answer;
}

// Sends the conversation (newest message last) to FastSerial AI and gives back its checked answer.
// `today` is the patient's date, e.g. "2026-11-27", for "today / tomorrow / this week".
export async function askAgent(messages: AgentMessage[], current: CurrentChoices, today: string): Promise<AgentAnswer> {
  // Only who said it and what was said (the chat's extra details stay on the phone)
  const recent = messages.slice(-MAX_MESSAGES).map((message) => ({
    role: message.role,
    text: message.role === "patient" ? message.text.slice(0, MAX_LETTERS) : message.text,
  }));
  return cleanAnswer(await askServer({ messages: recent, current, today }));
}
