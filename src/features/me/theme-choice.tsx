"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Chips } from "@/components/ui/chips";

const CHOICES = [
  ["system", "Match device"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;
const never = () => () => {};

export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(never, () => true, () => false);
  const value = CHOICES.find(([key]) => ready && key === theme)?.[0] ?? null;
  return (
    <Chips label="Appearance" labelClass="text-xl font-semibold" options={CHOICES} value={value} onPick={setTheme} />
  );
}
