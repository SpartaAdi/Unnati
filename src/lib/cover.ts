"use client";

import { useSyncExternalStore } from "react";
import { COVERED_KEY as KEY } from "./cover-first";

const listeners = new Set<() => void>();
const page = () => document.documentElement;

export function setCovered(on: boolean) {
  if (on) page().dataset.covered = "";
  else delete page().dataset.covered;
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // No storage: it is open again after a reload.
  }
  listeners.forEach((tell) => tell());
}

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** Whether this device covers what is his. */
export const useCovered = () => useSyncExternalStore(listen, () => "covered" in page().dataset, () => false);
