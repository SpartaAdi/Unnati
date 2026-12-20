"use client";

import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { LevelUnlockModal } from "@/components/level-unlock-modal";
import { OfflineSyncWatcher } from "@/components/offline-sync-watcher";
import { useAppData } from "@/components/app-data-provider";
import { getEffectiveLevel } from "@/lib/unlocks";

export function AppShell({ children }: { children: ReactNode }) {
  const { mode, userId, profile } = useAppData();
  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = profile?.active_days ?? 0;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-canvas">
      {/* Frosted fixed safe-area top spacer so scrolling cards never bleed under the iPhone clock/Dynamic Island */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-canvas/90 backdrop-blur-md"
      />
      <OfflineSyncWatcher userId={userId} />
      <main className="mx-auto w-full max-w-[440px] overflow-x-hidden px-4 pb-32 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {children}
      </main>
      <BottomNav effectiveLevel={effectiveLevel} activeDays={activeDays} />
      {profile && (
        <LevelUnlockModal
          profileId={profile.id}
          mode={mode}
          newLevel={effectiveLevel}
          celebratedLevel={profile.celebrated_level ?? 1}
        />
      )}
    </div>
  );
}
