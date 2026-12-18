/*
  Wide screens. Tablets and computers (768 pixels wide and up): the doctor list shows the map
  as a column next to the list, instead of behind a "Map" button. Big screens (1280 pixels and up):
  FastSerial AI's chat is a column on the right too. Phones keep one column.
*/
import { useLayoutEffect, useSyncExternalStore } from "react";

// Where wide screens start: the same as the "md:" classes on screen (768 pixels)
const WIDE_SCREEN_QUERY = "(min-width: 768px)";
// Where big screens start: the same as the "xl:" classes on screen (1280 pixels)
const BIG_SCREEN_QUERY = "(min-width: 1280px)";

// How wide the doctor list is on wide screens. The panels that slide up (doctor pop-up, filters)
// use the same width, so they sit right over the list.
export const LIST_COLUMN_WIDTH = "md:w-[440px] lg:w-[480px]";

// Tells React when the screen crosses one of the lines above (e.g. a computer window is resized)
function subscribe(onChange: () => void) {
  const queries = [window.matchMedia(WIDE_SCREEN_QUERY), window.matchMedia(BIG_SCREEN_QUERY)];
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => queries.forEach((query) => query.removeEventListener("change", onChange));
}

// True on a tablet or computer screen; false on a phone (and while the page is prepared on the server)
export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(WIDE_SCREEN_QUERY).matches, () => false);
}

// True on a big screen (1280 pixels and up), where the chat sits next to the list
export function useBigScreen(): boolean {
  return useSyncExternalStore(subscribe, isBigScreen, () => false);
}

// Checks right now (outside drawing) whether the screen is big enough for the chat column
export function isBigScreen(): boolean {
  return window.matchMedia(BIG_SCREEN_QUERY).matches;
}

// Lets the page use the whole width on tablets and computers while this screen is showing (see app/layout.tsx).
// A mark on the page that ends as soon as the screen goes away or is hidden (Next.js keeps the list hidden
// in the background while the chat or a booking page is open, and those must stay a phone-width column).
export function useWholeWidthPage() {
  useLayoutEffect(() => {
    document.body.classList.add("wide-page");
    return () => document.body.classList.remove("wide-page");
  }, []);
}
