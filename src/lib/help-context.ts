"use client";

import { createContext, useContext } from "react";

/** Help from real people. One place, reachable from every box. */
export interface HelpLine {
  /** While it is open every other dialog steps aside. */
  open: boolean;
  show(): void;
  /** Keeps unsafe words as a private entry, whichever box they were written in, and shows help. */
  keep(text: string): Promise<void>;
}

export const HelpContext = createContext<HelpLine | null>(null);

export function useHelp(): HelpLine {
  const help = useContext(HelpContext);
  if (!help) throw new Error("useHelp needs HelpProvider");
  return help;
}
