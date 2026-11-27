/*
  The shared look of the booking screens: the big red button, the input boxes,
  and the step title and hint text. Kept in one place so every step looks the same.
*/

// The big red button at the bottom of each step (greyed out while it can't be pressed)
export const primaryButton =
  "min-h-12 w-full rounded-xl bg-brand text-[15px] font-semibold text-white active:bg-brand-dark disabled:bg-line disabled:text-muted";

// The box for typing a phone number
export const textBox =
  "min-h-13 w-full rounded-xl border border-line bg-white px-4 text-[18px] tracking-wide outline-none focus:border-brand";

// The box for typing a code: big, centred, spaced-out digits
export const codeBox = `${textBox} text-center text-[24px] font-semibold tracking-[0.4em]`;

// The title at the top of each step
export const stepTitle = "m-0 text-[20px] font-semibold leading-snug tracking-tight";

// The grey explanation under a title
export const stepHint = "m-0 text-[14px] leading-snug text-muted";
