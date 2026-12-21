"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Info, X } from "lucide-react";
import { useAppData } from "@/components/app-data-provider";
import { AskUnnatiSheet } from "@/components/ask-unnati-sheet";
import { BottomNav } from "@/components/bottom-nav";
import { DesktopSidebar } from "@/components/desktop-sidebar";
import { LevelUnlockModal } from "@/components/level-unlock-modal";
import { OfflineSyncWatcher } from "@/components/offline-sync-watcher";
import { QuickActionSheet } from "@/components/quick-action-sheet";
import { getPageGuide } from "@/lib/page-guides";
import { getEffectiveLevel } from "@/lib/unlocks";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

const emptySubscribe = () => () => {};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { mode, userId, profile, stats } = useAppData();
  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = profile?.active_days ?? 0;
  const xpTotal = stats?.xp ?? profile?.xp ?? 0;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const guide = getPageGuide(pathname);

  useBodyScrollLock(infoOpen);

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInfoOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [infoOpen]);

  return (
    <div className="min-h-screen overflow-x-hidden overflow-y-auto bg-canvas">
      {/* Frosted safe-area top spacer on mobile so scrolling cards never bleed under the iPhone clock */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-canvas/90 backdrop-blur-md lg:hidden"
      />

      <OfflineSyncWatcher userId={userId} />

      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        xpTotal={xpTotal}
        onOpenQuickCapture={() => setQuickOpen(true)}
        onOpenInfo={() => setInfoOpen(true)}
        onOpenAsk={() => setAskOpen(true)}
      />

      <div
        className={`transition-[padding-left] duration-200 ${
          sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-[240px]"
        }`}
      >
        <main className="mx-auto w-full max-w-[440px] px-4 pb-32 pt-[max(0.75rem,env(safe-area-inset-top))] lg:max-w-6xl lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <BottomNav onOpenQuickCapture={() => setQuickOpen(true)} />

      <AnimatePresence>
        {quickOpen && (
          <QuickActionSheet
            onClose={() => setQuickOpen(false)}
            effectiveLevel={effectiveLevel}
            activeDays={activeDays}
          />
        )}
      </AnimatePresence>

      <AskUnnatiSheet
        open={askOpen}
        onClose={() => setAskOpen(false)}
        pageTitle={guide.pageTitle}
      />

      {mounted &&
        createPortal(
          <AnimatePresence>
            {infoOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setInfoOpen(false)}
                role="dialog"
                aria-modal="true"
                aria-label={guide.infoTitle}
                className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-[2rem] border border-border-subtle bg-surface p-6 shadow-2xl"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-indigo">
                      <Info className="h-4 w-4" />
                      <p className="text-xs font-semibold uppercase tracking-[0.12em]">
                        What this page is for
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInfoOpen(false)}
                      aria-label="Close info"
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <h2 className="mt-2 text-xl font-bold tracking-tight text-ink">
                    {guide.infoTitle}
                  </h2>
                  <ul className="mt-4 space-y-2.5">
                    {guide.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => setInfoOpen(false)}
                    className="mt-6 min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
                  >
                    Got it
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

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
