/*
  Helpers for days and times: the next few days from today,
  whether a doctor's chamber is open on a day, and nice labels like "5–9 PM".
*/
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";

export type DayInfo = {
  offset: number; // 0 = today, 1 = tomorrow, ...
  date: string; // year-month-day, e.g. "2026-11-28" (how the database and the booking server name a day)
  weekday: number; // 0 = Sunday ... 6 = Saturday
  dayOfMonth: number;
  month: number; // 0 = January
};

export type DayStatus =
  | { kind: "open"; left: number }
  | { kind: "full" }
  | { kind: "closed" };

// Turns a date into year-month-day text, e.g. "2026-11-28"
export function toDateText(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Reads year-month-day text like "2026-11-28" back into a date; gives null if it isn't a real date
export function parseDateText(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toDateText(date) === text ? date : null;
}

// Turns year-month-day text into a label like "Sat 28 Nov"
export function formatDateText(text: string): string {
  const date = parseDateText(text);
  if (!date) return text;
  return `${words.days.weekdays[date.getDay()]} ${date.getDate()} ${words.days.months[date.getMonth()]}`;
}

// Makes a list of the next `count` days, starting with today
export function getNextDays(today: Date, count: number): DayInfo[] {
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    return {
      offset,
      date: toDateText(date),
      weekday: date.getDay(),
      dayOfMonth: date.getDate(),
      month: date.getMonth(),
    };
  });
}

// Works out if a doctor's chamber is open on a day, and how many serials are left
export function getDayStatus(doctor: Doctor, day: DayInfo): DayStatus {
  if (doctor.offDays.includes(day.weekday)) return { kind: "closed" };
  const left = doctor.serialsLeft[day.offset] ?? 0;
  return left > 0 ? { kind: "open", left } : { kind: "full" };
}

// Gives the short name of a day: "Today", or "Mon", "Tue" ...
export function getDayName(day: DayInfo): string {
  return day.offset === 0 ? words.days.today : words.days.weekdays[day.weekday];
}

// Gives a short label for a day, e.g. "Thu 27" (used on the "Get serial" button)
export function getShortDayLabel(day: DayInfo): string {
  return day.offset === 0 ? words.days.today : `${getDayName(day)} ${day.dayOfMonth}`;
}

// Finds the first day with a free serial for a doctor (e.g. Fri 28 with 5 left), or null if none
export function getNextFreeDay(doctor: Doctor, days: DayInfo[]): { day: DayInfo; left: number } | null {
  for (const day of days) {
    const status = getDayStatus(doctor, day);
    if (status.kind === "open") return { day, left: status.left };
  }
  return null;
}

// Gives a longer label for a day, e.g. "Thu 27 Nov"
export function getLongDayLabel(day: DayInfo): string {
  return `${words.days.weekdays[day.weekday]} ${day.dayOfMonth} ${words.days.months[day.month]}`;
}

// Turns an hour on the 24-hour clock into "5 PM" style text
export function formatHour(hour: number): string {
  const twelveHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelveHour} ${hour < 12 ? words.time.am : words.time.pm}`;
}

// Turns chamber hours into "5–9 PM", or "10 AM–1 PM" when it crosses noon
export function formatChamberHours(chamber: Doctor["chamber"]): string {
  const sameHalf = chamber.start < 12 === chamber.end < 12;
  if (sameHalf) {
    const startNumber = chamber.start % 12 === 0 ? 12 : chamber.start % 12;
    return `${startNumber}–${formatHour(chamber.end)}`;
  }
  return `${formatHour(chamber.start)}–${formatHour(chamber.end)}`;
}

// Turns a fee number into "৳1,000"
export function formatFee(fee: number): string {
  return `${words.currency}${fee.toLocaleString("en-US")}`;
}

// Turns an exact amount into "৳97.30" (always two decimals: what Applink really takes)
export function formatExactFee(amount: number): string {
  return `${words.currency}${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Turns a date-and-time from the server (e.g. "2027-01-02T10:00:00Z") into "2 Jan", in Bangladesh time
export function formatDayMonth(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
}
