// Shared rules for how the booking addresses answer the website:
// problems as {"error": "<word>"} with a 4xx/5xx status, which websites may call us, and short log notes.
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { ApplinkError } from "../applink/client.js";
import { bangladeshTime } from "../log.js";

// A problem the screens know how to explain, e.g. wrong_code (400) or signed_out (401).
export class BookingProblem extends Error {
  readonly status: number;
  readonly code: string;

  // Keeps the HTTP status and the error word the screens look for.
  constructor(status: number, code: string) {
    super(code);
    this.name = "BookingProblem";
    this.status = status;
    this.code = code;
  }
}

// Writes one short line to the server's log (never codes, keys or full phone numbers).
export function note(text: string): void {
  console.log(`${bangladeshTime()} [booking] ${text}`);
}

// Turns an Applink problem into a word the screens understand.
// Anything unexpected becomes applink_down, and the real code goes to the server log.
export function problemFromApplink(error: unknown, what: string): BookingProblem {
  if (error instanceof ApplinkError) {
    switch (error.statusCode) {
      case "E1850":
        return new BookingProblem(400, "wrong_code");
      case "E1851":
      case "E1855":
        return new BookingProblem(400, "code_expired");
      case "E1326":
      case "E1378": // "Insufficient balance." (what the real Applink sent on 28 Nov)
        return new BookingProblem(400, "not_enough_balance");
      case "E1308":
        return /balance/i.test(error.statusDetail)
          ? new BookingProblem(400, "not_enough_balance")
          : new BookingProblem(400, "payment_failed");
      case "E1343":
        return new BookingProblem(403, "number_not_allowed");
    }
    note(`Applink problem while trying to ${what}: ${error.statusCode} ${error.statusDetail}`);
    return new BookingProblem(502, "applink_down");
  }
  note(`No answer from Applink while trying to ${what}: ${error instanceof Error ? error.message : String(error)}`);
  return new BookingProblem(502, "applink_down");
}

// True for the Mac's test website opened from a phone on the same home or hotspot network,
// e.g. http://172.20.10.2:3000 or http://192.168.0.5:3000 (private network addresses only).
export function isPrivateNetworkWebsite(origin: string): boolean {
  const match = /^http:\/\/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):3000$/.exec(origin);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

// Lets the website (which runs on another address) call our booking addresses from the browser.
// Allowed: the addresses in WEBSITE_ORIGINS, and in practice mode only, the Mac's test website opened
// from a phone on the same network (the hotspot demo). Also answers the browser's "may I?" check first.
export function allowWebsite(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const allowed =
    !!origin &&
    (config.websiteOrigins.includes(origin) || (config.applinkMode === "practice" && isPrivateNetworkWebsite(origin)));
  if (origin && allowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}

// Answers every problem the same way: {"error": "<word>"} with the right status.
// Unexpected problems are logged and answered as server_error, without details.
export function answerProblems(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof BookingProblem) {
    res.status(error.status).json({ error: error.code });
    return;
  }
  const bodyProblem = error as { type?: string; status?: number };
  if (bodyProblem?.type === "entity.parse.failed" || bodyProblem?.type === "entity.too.large") {
    res.status(400).json({ error: "bad_request" });
    return;
  }
  note(`Unexpected problem: ${error instanceof Error ? error.message : String(error)}`);
  res.status(500).json({ error: "server_error" });
}
