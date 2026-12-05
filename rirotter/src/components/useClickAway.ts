"use client";

import { useEffect, type RefObject } from "react";

/** ref の外側をクリック/タップ、または Esc で onAway を呼ぶ（ポップアップメニュー用） */
export function useClickAway(ref: RefObject<HTMLElement | null>, active: boolean, onAway: () => void) {
  useEffect(() => {
    if (!active) return;
    const down = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onAway();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onAway();
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("touchstart", down);
      document.removeEventListener("keydown", key);
    };
  }, [ref, active, onAway]);
}
