"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { Compass, Plus, Sun, TrendingUp, User } from "lucide-react";
import { QuickActionSheet } from "@/components/quick-action-sheet";
import type { UnlockLevel } from "@/lib/unlocks";

const LEFT_TABS = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/blueprint", label: "Blueprint", icon: Compass },
] as const;

const RIGHT_TABS = [
  { href: "/trends", label: "Trends", icon: TrendingUp },
  { href: "/me", label: "Me", icon: User },
] as const;

function isTabActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Sun;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={true}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[48px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-[11px] font-medium transition active:scale-95 ${
        active
          ? "text-ink"
          : "text-ink-muted hover:text-ink-secondary"
      }`}
    >
      <span
        className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
          active ? "bg-surface-muted" : "bg-transparent"
        }`}
      >
        <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.25 : 1.9} />
      </span>
      <span>{label}</span>
    </Link>
  );
}

export function BottomNav({
  effectiveLevel = 1,
  activeDays = 0,
}: {
  effectiveLevel?: UnlockLevel;
  activeDays?: number;
}) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Primary"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 safe-pb"
      >
        <div className="pointer-events-auto relative flex w-full max-w-[408px] items-center justify-between gap-1 rounded-[1.75rem] border border-border-subtle bg-surface/95 px-2 py-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.09)] backdrop-blur-md">
          <div className="flex flex-1 items-center justify-around">
            {LEFT_TABS.map((tab) => (
              <TabLink
                key={tab.href}
                href={tab.href}
                label={tab.label}
                icon={tab.icon}
                active={isTabActive(pathname, tab.href)}
              />
            ))}
          </div>

          <div className="relative flex w-16 shrink-0 items-center justify-center">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Open quick capture menu"
              className="absolute -top-8 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-canvas shadow-[0_8px_24px_rgba(0,0,0,0.22)] ring-4 ring-canvas transition hover:scale-105 active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </div>

          <div className="flex flex-1 items-center justify-around">
            {RIGHT_TABS.map((tab) => (
              <TabLink
                key={tab.href}
                href={tab.href}
                label={tab.label}
                icon={tab.icon}
                active={isTabActive(pathname, tab.href)}
              />
            ))}
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {sheetOpen && (
          <QuickActionSheet
            onClose={() => setSheetOpen(false)}
            effectiveLevel={effectiveLevel}
            activeDays={activeDays}
          />
        )}
      </AnimatePresence>
    </>
  );
}
