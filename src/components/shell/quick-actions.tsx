"use client";

export interface QuickAction {
  id: string;
  label: string;
  open(): void;
}

/** The one list behind the dock's + and the sidebar button. While it is empty, neither is shown. */
export function useQuickActions(): QuickAction[] {
  return [];
}
