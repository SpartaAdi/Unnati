"use client";

import { useRef } from "react";

/** Ignores a second press while the first is still being saved. */
export function useOnce<A extends unknown[]>(act: ((...args: A) => unknown) | undefined) {
  const busy = useRef(false);
  return async (...args: A) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await act?.(...args);
    } finally {
      busy.current = false;
    }
  };
}
