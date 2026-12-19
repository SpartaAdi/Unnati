import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import type { UnlockLevel } from "@/lib/unlocks";

export function AppShell({
  children,
  effectiveLevel = 1,
  activeDays = 0,
}: {
  children: ReactNode;
  effectiveLevel?: UnlockLevel;
  activeDays?: number;
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <main className="mx-auto w-full max-w-[440px] px-4 pb-32 safe-pt">
        {children}
      </main>
      <BottomNav effectiveLevel={effectiveLevel} activeDays={activeDays} />
    </div>
  );
}
