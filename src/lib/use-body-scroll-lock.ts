"use client";

import { useEffect } from "react";

let lockCount = 0;
let savedOverflow = "";

/**
 * Safely locks document body scrolling while a modal/overlay is open,
 * supporting nested dialogs and always restoring the original style on unmount.
 */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    if (lockCount === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = savedOverflow;
      }
    };
  }, [active]);
}
