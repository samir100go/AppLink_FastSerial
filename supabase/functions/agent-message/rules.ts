// The allowed values for the AI agent, and the checks on what comes in (from the screens) and what
// goes out (from the AI). Nothing the AI says reaches the screens without passing these checks.
// The values must match frontend/src/lib/filters.ts and the database's care_reasons table.

export const DOCTOR_TYPES = ["heart", "skin", "kidney"] as const;
export type DoctorType = (typeof DOCTOR_TYPES)[number];

// "What brings you in?" reasons for each kind of doctor (same ids as the care_reasons table).
export const CARE_IDS_BY_TYPE: Record<DoctorType, readonly string[]> = {
  heart: ["checkup", "bp", "palpitations", "cholesterol", "afterHeartAttack", "heartFailure"],
  skin: ["acne", "itchyRash", "fungalInfection", "hairLoss", "pigmentation"],
  kidney: ["kidneyCheck", "ckd", "dialysis", "kidneyStones", "swelling"],
};
export const ALL_CARE_IDS = Object.values(CARE_IDS_BY_TYPE).flat();

// Filter values (same as the screens' filters).
export const FILTER_VALUES = {
  date: ["today", "tomorrow", "thisWeek"],
  time: ["after10am", "after1pm", "after3pm", "after5pm", "after7pm"],
  distance: ["within1km", "within3km", "within5km", "within10km"],
  fee: ["upTo800", "upTo1000", "upTo1500"],
} as const;
type ChoiceFilter = keyof typeof FILTER_VALUES;

export type Filters = {
  date: string | null;
  time: string | null;
  distance: string | null;
  fee: string | null;
  femaleOnly: boolean;
};
export type Current = { doctorType: DoctorType | null; careId: string | null; filters: Filters };
export type ChatMessage = { role: "patient" | "agent"; text: string };
export type AgentRequest = { messages: ChatMessage[]; current: Current; today: string };

// What the AI is allowed to answer (the OpenAI answer format in prompt.ts gives exactly these fields).
// "keep" = leave as it is now, "none" = clear it.
export type AiAnswer = {
  language: "en" | "bn";
  doctorType: "keep" | DoctorType;
  otherSpecialty: string | null;
  careId: string;
  date: string;
  time: string;
  distance: string;
  fee: string;
  femaleOnly: "keep" | "yes" | "no";
  emergencyMessage: string | null;
  warning: string | null;
  reply: string;
};

// What the screens get back.
export type AgentAnswer = {
  reply: string;
  warning: string | null;
  emergency: { message: string } | null;
  doctorType: DoctorType | null;
  otherSpecialty: string | null;
  careId: string | null;
  filters: Filters;
  picks: null;
};

// A problem with the request, answered as {"error": "bad_request"}.
export class BadRequest extends Error {}

// Bangla letters (the Bengali block of Unicode).
const BANGLA_LETTERS = /[ঀ-৿]/;

// Spelling slips the AI has made, and the right spelling (seen 27 Nov: "সিরাল" for "সিরিয়াল").
const SPELLING_FIXES: [RegExp, string][] = [[/সিরাল/g, "সিরিয়াল"]];

// True if the text has any Bangla letters.
export function hasBangla(text: string | null | undefined): boolean {
  return BANGLA_LETTERS.test(text ?? "");
}

// The patient's newest message (the reply must be in its language).
export function lastPatientText(request: AgentRequest): string {
  return request.messages[request.messages.length - 1].text;
}

// Checks the AI kept to one language: a Bangla-letters message needs a Bangla answer; otherwise the AI says
// whether it was English or Bangla typed in English letters. An English answer may not contain a single
// Bangla letter, and a Bangla answer must actually be in Bangla letters. Gives back a note for a retry, or null.
export function languageProblem(ai: AiAnswer, request: AgentRequest): string | null {
  const expected = hasBangla(lastPatientText(request)) ? "bn" : ai.language;
  const texts = [ai.reply, ai.warning, ai.emergencyMessage, ai.otherSpecialty];
  if (expected === "en" && texts.some((text) => hasBangla(text))) {
    return "Your last answer mixed in Bangla letters. The patient wrote in English: write reply, warning, emergencyMessage and otherSpecialty entirely in English, with no Bangla letters at all.";
  }
  if (expected === "bn" && !hasBangla(ai.reply)) {
    return "Your last answer was not in Bangla. The patient wrote in Bangla: write reply, warning, emergencyMessage and otherSpecialty entirely in Bangla script.";
  }
  return null;
}

// Corrects known spelling slips in a text.
function fixSpelling(text: string | null): string | null {
  if (text === null) return null;
  return SPELLING_FIXES.reduce((fixed, [wrong, right]) => fixed.replace(wrong, right), text);
}

// Gives back the value if it's one of the allowed ones, otherwise null.
function oneOf(value: unknown, allowed: readonly string[]): string | null {
  return typeof value === "string" && allowed.includes(value) ? value : null;
}

// Trims a text and cuts it to a maximum length; gives null for empty text.
function shortText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

// Gives today's date in Bangladesh as "2026-11-27" (used when the screens don't send a valid one).
function bangladeshToday(): string {
  return new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10);
}

// Checks what the screens sent and tidies it. Unknown filter values become "not set"; a missing or
// broken conversation is a bad request. Keeps the last 20 messages and cuts very long texts.
export function checkRequest(body: unknown): AgentRequest {
  if (!body || typeof body !== "object") throw new BadRequest("no body");
  const raw = body as { messages?: unknown; current?: unknown; today?: unknown };
  if (!Array.isArray(raw.messages)) throw new BadRequest("no messages");

  const messages: ChatMessage[] = [];
  for (const item of raw.messages.slice(-20)) {
    const role = (item as { role?: unknown })?.role;
    const text = shortText((item as { text?: unknown })?.text, role === "patient" ? 1000 : 2000);
    if ((role === "patient" || role === "agent") && text) messages.push({ role, text });
  }
  if (messages.length === 0 || messages[messages.length - 1].role !== "patient") throw new BadRequest("last message must be the patient's");

  const current = (raw.current ?? {}) as { doctorType?: unknown; careId?: unknown; filters?: Record<string, unknown> };
  const doctorType = oneOf(current.doctorType, DOCTOR_TYPES) as DoctorType | null;
  const careId = doctorType ? oneOf(current.careId, CARE_IDS_BY_TYPE[doctorType]) : null;
  const given = current.filters ?? {};
  const filters: Filters = {
    date: oneOf(given.date, FILTER_VALUES.date),
    time: oneOf(given.time, FILTER_VALUES.time),
    distance: oneOf(given.distance, FILTER_VALUES.distance),
    fee: oneOf(given.fee, FILTER_VALUES.fee),
    femaleOnly: given.femaleOnly === true,
  };
  const today = typeof raw.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.today) && !Number.isNaN(Date.parse(raw.today))
    ? raw.today
    : bangladeshToday();
  return { messages, current: { doctorType, careId, filters }, today };
}

// Applies one filter answer from the AI: "keep" = as now, "none" = clear, an allowed value = use it,
// anything else = as now (so a confused AI can never wipe the patient's filters).
function applyChoice(name: ChoiceFilter, answer: string, now: string | null): string | null {
  if (answer === "none") return null;
  return oneOf(answer, FILTER_VALUES[name]) ?? now;
}

// Turns the AI's answer into the answer for the screens: the complete set of filters after this
// message, a reason that belongs to the chosen kind of doctor, and short, trimmed texts.
export function toAgentAnswer(ai: AiAnswer, current: Current): AgentAnswer {
  const otherSpecialty = shortText(ai.otherSpecialty, 60);
  // If the patient needs a kind of doctor we don't have, the list's kind of doctor and reason stay as they are.
  let doctorType = otherSpecialty ? current.doctorType : (oneOf(ai.doctorType, DOCTOR_TYPES) as DoctorType | null) ?? current.doctorType;
  let careId: string | null = otherSpecialty
    ? current.careId
    : ai.careId === "none" ? null : (oneOf(ai.careId, ALL_CARE_IDS) ?? current.careId);
  if (!doctorType) careId = null;
  if (doctorType && careId && !CARE_IDS_BY_TYPE[doctorType].includes(careId)) careId = null;
  if (!doctorType) doctorType = null;

  const filters: Filters = {
    date: applyChoice("date", ai.date, current.filters.date),
    time: applyChoice("time", ai.time, current.filters.time),
    distance: applyChoice("distance", ai.distance, current.filters.distance),
    fee: applyChoice("fee", ai.fee, current.filters.fee),
    femaleOnly: ai.femaleOnly === "yes" ? true : ai.femaleOnly === "no" ? false : current.filters.femaleOnly,
  };
  const emergencyMessage = fixSpelling(shortText(ai.emergencyMessage, 400));
  return {
    reply: fixSpelling(shortText(ai.reply, 700)) ?? "",
    warning: fixSpelling(shortText(ai.warning, 400)),
    emergency: emergencyMessage ? { message: emergencyMessage } : null,
    doctorType,
    otherSpecialty: fixSpelling(otherSpecialty),
    careId,
    filters,
    picks: null,
  };
}
