// Usage limits for the AI agent, so the OpenAI bill can't run away (the user's choice, 27 Nov):
// 20 messages per visitor in 10 minutes, and 300 messages a day in total.
// The counting happens in the database (public.agent_try_use). Only a scrambled copy of the
// visitor's internet address is stored, and it changes every day.

const PER_VISITOR = 20;
const WINDOW_MINUTES = 10;
const PER_DAY = 300;

// Makes a scrambled copy (hash) of the visitor's address, mixed with today's date,
// so the same visitor can be counted without storing who they are.
async function scrambledVisitor(request: Request, today: string): Promise<string> {
  const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`fastserial|${today}|${address}`));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Counts one message for this visitor if the limits allow it. Gives back "ok", "visitor_limit" or
// "daily_limit". If the database can't be asked, it says no ("error"), to be safe with the bill.
export async function tryUse(request: Request, today: string): Promise<string> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return "error";
  try {
    const response = await fetch(`${url}/rest/v1/rpc/agent_try_use`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        p_visitor: await scrambledVisitor(request, today),
        p_per_visitor: PER_VISITOR,
        p_window_minutes: WINDOW_MINUTES,
        p_per_day: PER_DAY,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return "error";
    return String(await response.json());
  } catch {
    return "error";
  }
}
