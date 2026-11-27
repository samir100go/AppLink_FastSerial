// The AI agent's address (backend step 3): POST https://<project>.supabase.co/functions/v1/agent-message
// It runs on Supabase (in Singapore), not on our Azure server, because OpenAI refuses Hong Kong.
// The screens send the whole conversation and the list's current settings; this answers with a short
// reply in the patient's language, the kind of doctor, the complete filters and any emergency warning.
// Conversations are never saved (the user's choice); only a count is kept, for the usage limits.
import { askAi, AiProblem } from "./openai.ts";
import { tryUse } from "./limits.ts";
import { BadRequest, checkRequest, languageProblem, toAgentAnswer } from "./rules.ts";

// The website addresses allowed to call this from a browser (same as the booking server).
const WEBSITE_ORIGINS = ["https://app-link-fast-serial.vercel.app", "http://localhost:3000"];
// Bigger requests than this are refused (20 messages of up to 1,000 characters fit easily).
const MAX_BODY_BYTES = 64_000;

// True for the Mac's test website opened from a phone on the same home or hotspot network
// (the practice demo), e.g. http://172.20.10.2:3000: private network addresses on port 3000 only.
function isPrivateNetworkWebsite(origin: string): boolean {
  const match = /^http:\/\/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):3000$/.exec(origin);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

// Builds the headers that let the allowed websites read our answers (CORS).
function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  const headers: Record<string, string> = { Vary: "Origin", "Cache-Control": "no-store" };
  if (WEBSITE_ORIGINS.includes(origin) || isPrivateNetworkWebsite(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, apikey, x-client-info";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}

// Answers with JSON and the right headers. Also says which Supabase region answered, for checking.
function answer(request: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json; charset=utf-8",
      "x-served-from": Deno.env.get("SB_REGION") ?? "unknown",
    },
  });
}

// Writes one short line to the function's log: never the conversation, only what happened and how long it took.
function note(fields: Record<string, unknown>): void {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...fields }));
}

// Handles one request from the screens.
async function handle(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return answer(request, 405, { error: "bad_request" });

  const started = Date.now();
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return answer(request, 400, { error: "bad_request" });

  let agentRequest;
  try {
    agentRequest = checkRequest(JSON.parse(text));
  } catch (error) {
    if (error instanceof BadRequest || error instanceof SyntaxError) return answer(request, 400, { error: "bad_request" });
    throw error;
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  if (!apiKey || !model) {
    note({ result: "not_set_up", missing: !apiKey ? "OPENAI_API_KEY" : "OPENAI_MODEL" });
    return answer(request, 503, { error: "server_error" });
  }

  const allowed = await tryUse(request, agentRequest.today);
  if (allowed !== "ok") {
    note({ result: allowed });
    return answer(request, allowed === "error" ? 503 : 429, { error: allowed === "error" ? "server_error" : "too_many_tries" });
  }

  try {
    let { answer: aiAnswer, tokens } = await askAi(agentRequest, apiKey, model);
    // Wrong or mixed language: ask once more with a firm note (only happens when something went wrong).
    const problem = languageProblem(aiAnswer, agentRequest);
    let retried = false;
    if (problem) {
      try {
        const second = await askAi(agentRequest, apiKey, model, problem);
        aiAnswer = second.answer;
        tokens += second.tokens;
        retried = true;
      } catch (error) {
        if (!(error instanceof AiProblem)) throw error; // keep the first answer if the second try fails
      }
    }
    const result = toAgentAnswer(aiAnswer, agentRequest.current);
    note({
      result: "ok", ms: Date.now() - started, model, tokens, emergency: result.emergency !== null,
      retried, stillMixed: retried && languageProblem(aiAnswer, agentRequest) !== null,
    });
    return answer(request, 200, result);
  } catch (error) {
    if (!(error instanceof AiProblem)) throw error;
    note({ result: "ai_problem", ms: Date.now() - started, model, problem: error.message });
    return answer(request, 502, { error: "server_error" });
  }
}

Deno.serve(async (request) => {
  try {
    return await handle(request);
  } catch (error) {
    note({ result: "unexpected", problem: error instanceof Error ? error.message : String(error) });
    return answer(request, 500, { error: "server_error" });
  }
});
