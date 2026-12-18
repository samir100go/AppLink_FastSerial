"use client";

/*
  A panel that slides up from the bottom of the screen (used for the doctor
  pop-up and the filter choices). It closes when you swipe it down, tap the
  dimmed area, tap ×, or press the phone's back button. On tablets and computers
  it slides up right over the doctor list's column (the user's choice 3C): on the right next to the map,
  or in the middle on big screens (map on the left, chat on the right).
*/
import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { words } from "@/data/words";
import { LIST_COLUMN_WIDTH } from "@/lib/screenSize";
import { useBackButtonClose, useLockPageScroll } from "@/lib/useOverlay";

type BottomSheetProps = {
  name: string; // short name used in the web address while open, e.g. "doctor"
  label: string; // read out by screen readers
  open: boolean;
  onClose: () => void;
  tall?: boolean; // true = almost full screen, false = only as tall as its content
  footer?: ReactNode; // stays stuck to the bottom (e.g. the "Get serial" button)
  children: ReactNode;
};

type DragState = { startX: number; startY: number; canDrag: boolean; decided: boolean; dragging: boolean };

// How far (in pixels) you have to swipe down before the panel closes
const CLOSE_DISTANCE = 90;

// The slide-up panel itself
export function BottomSheet({ name, label, open, onClose, tall = false, footer, children }: BottomSheetProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [dragY, setDragY] = useState(0);
  // The phone's back button closes the panel; the list behind can't scroll while it's open
  useBackButtonClose("sheet", name, open, onClose);
  useLockPageScroll(open);

  // Remembers where a finger touched down, to tell a swipe-down apart from scrolling
  function handleTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    const atTop = (scrollRef.current?.scrollTop ?? 0) <= 0;
    dragRef.current = { startX: touch.clientX, startY: touch.clientY, canDrag: atTop, decided: false, dragging: false };
  }

  // Moves the panel down with the finger, but only for downward swipes from the top
  function handleTouchMove(event: TouchEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const touch = event.touches[0];
    const dx = touch.clientX - drag.startX;
    const dy = touch.clientY - drag.startY;
    if (!drag.decided && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      drag.decided = true;
      drag.dragging = drag.canDrag && dy > 0 && Math.abs(dy) > Math.abs(dx);
    }
    if (drag.dragging) setDragY(Math.max(0, dy));
  }

  // When the finger lifts: close if swiped far enough, otherwise spring back
  function handleTouchEnd() {
    const wasDragging = dragRef.current?.dragging;
    dragRef.current = null;
    if (wasDragging && dragY > CLOSE_DISTANCE) onClose();
    setDragY(0);
  }

  const panelPosition = open ? `translateY(${dragY}px)` : "translateY(100%)";

  return (
    <div
      inert={!open}
      className={`fixed inset-0 z-40 transition-[visibility] duration-300 ${open ? "visible" : "invisible"}`}
    >
      {/* Dimmed background: tap it to close */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ transform: panelPosition }}
        className={`absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-md flex-col rounded-t-2xl bg-white shadow-[0_-8px_32px_rgba(0,0,0,0.18)] md:right-(--gap) md:left-auto md:mx-0 md:max-w-none xl:inset-x-0 xl:mx-auto ${LIST_COLUMN_WIDTH} ${
          tall ? "h-[92dvh]" : "max-h-[85dvh]"
        } ${dragY > 0 ? "" : "transition-transform duration-300 ease-out"}`}
      >
        {/* Grey handle bar and × button */}
        <div className="relative flex h-9 flex-none items-center justify-center">
          <div className="h-1.5 w-10 rounded-full bg-line" />
          <button
            type="button"
            onClick={onClose}
            aria-label={words.popup.close}
            className="absolute right-3 top-2 flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-muted active:bg-quote"
          >
            ×
          </button>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-auto overflow-y-auto overscroll-contain">
          {children}
        </div>

        {footer && (
          <div className="flex-none border-t border-line-soft bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
