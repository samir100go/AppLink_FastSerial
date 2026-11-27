// Asks OpenAI for the agent's answer in the fixed format (prompt.ts). The key and the model's name
// come from the function's secret settings (OPENAI_API_KEY, OPENAI_MODEL), never from the code.
import { ANSWER_FORMAT, buildMessages } from "./prompt.ts";
import type { AgentRequest, AiAnswer } from "./rules.ts";

// An answer must come back within this time, or the screens get "Sorry, I can't answer right now".
const TIMEOUT_MS = 20_000;

// Something went wrong with OpenAI (no answer, an error, or an answer in the wrong shape).
export class AiProblem extends Error {}

// Builds the model-specific settings: newer "thinking" models (gpt-5...) get the least thinking time,
// so they answer fast; the others get a low "creativity" setting, so answers stay steady.
function modelSettings(model: string): Record<string, unknown> {
  return model.startsWith("gpt-5") || model.startsWith("o") ? { reasoning_effort: "low" } : { temperature: 0.2 };
}

// Sends the conversation to OpenAI and gives back its answer plus how many word-pieces (tokens) it used.
// `retryNote` is only given on a second try, to say what was wrong with the first answer.
export async function askAi(
  request: AgentRequest,
  apiKey: string,
  model: string,
  retryNote?: string,
): Promise<{ answer: AiAnswer; tokens: number }> {
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: buildMessages(request, retryNote),
        response_format: { type: "json_schema", json_schema: { name: "fastserial_agent", strict: true, schema: ANSWER_FORMAT } },
        max_completion_tokens: 1200,
        ...modelSettings(model),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new AiProblem(`no answer from OpenAI: ${error instanceof Error ? error.message : String(error)}`);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AiProblem(`OpenAI said ${response.status} ${data?.error?.code ?? ""} ${String(data?.error?.message ?? "").slice(0, 120)}`);
  }
  const message = data?.choices?.[0]?.message;
  if (!message?.content || message.refusal) throw new AiProblem("OpenAI gave no usable answer");
  try {
    return { answer: JSON.parse(message.content) as AiAnswer, tokens: Number(data?.usage?.total_tokens ?? 0) };
  } catch {
    throw new AiProblem("OpenAI's answer wasn't in the expected format");
  }
}
