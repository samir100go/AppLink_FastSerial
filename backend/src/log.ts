// Writes notes to log files: one line of JSON per note, with the Bangladesh time in front.
import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

// Gives the current time in Bangladesh, e.g. "2026-11-24 21:55:03 +06".
export function bangladeshTime(date: Date = new Date()): string {
  const local = date.toLocaleString("sv-SE", { timeZone: "Asia/Dhaka", hour12: false });
  return `${local} +06`;
}

// Adds one note to the end of a log file, creating the folder first if it doesn't exist yet.
export async function writeLogLine(file: string, note: Record<string, unknown>): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const line = JSON.stringify({ time: bangladeshTime(), ...note });
  await appendFile(file, line + "\n", "utf8");
}
