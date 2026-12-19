import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { OfflineSyncWatcher } from "@/components/offline-sync-watcher";
import type { UnlockLevel } from "@/lib/unlocks";

export function AppShell({
  children,
  userId = null,
  effectiveLevel = 1,
  activeDays = 0,
}: {
  children: ReactNode;
  userId?: string | null;
  effectiveLevel?: UnlockLevel;
  activeDays?: number;
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <OfflineSyncWatcher userId={userId} />
      <main className="mx-auto w-full max-w-[440px] overflow-x-clip px-4 pb-36 safe-pt">
        {children}
      </main>
      <BottomNav effectiveLevel={effectiveLevel} activeDays={activeDays} />
    </div>
  );
}
