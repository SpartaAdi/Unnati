"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Compass,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  TrendingUp,
  User,
} from "lucide-react";
import { usePrivacy } from "@/components/privacy-provider";
import { UnnatiLogo } from "@/components/unnati-logo";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { getLevelInfo } from "@/lib/gamification";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/blueprint", label: "Blueprint", icon: Compass },
  { href: "/trends", label: "Trends", icon: TrendingUp },
  { href: "/me", label: "Me", icon: User },
] as const;

const emptySubscribe = () => () => {};

function isActiveRoute(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface DesktopSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  xpTotal: number;
  onOpenQuickCapture: () => void;
  onOpenInfo: () => void;
  onOpenAsk: () => void;
}

export function DesktopSidebar({
  collapsed,
  onToggleCollapse,
  xpTotal,
  onOpenQuickCapture,
  onOpenInfo,
  onOpenAsk,
}: DesktopSidebarProps) {
  const pathname = usePathname();
  const { blurred, toggleBlur } = usePrivacy();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const isDark = mounted && resolvedTheme === "dark";
  const levelInfo = getLevelInfo(xpTotal);

  return (
    <aside
      aria-label="Desktop navigation"
      className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border-subtle bg-surface/95 backdrop-blur-md transition-[width] duration-200 lg:flex ${
        collapsed ? "w-[76px]" : "w-[240px]"
      }`}
    >
      {/* Top: Brand + Level/XP */}
      <div className="flex flex-col gap-3 px-3.5 pt-5 pb-4">
        <div
          className={`flex items-center ${
            collapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <Link
            href="/"
            prefetch={true}
            className={`flex min-w-0 items-center ${collapsed ? "" : "gap-2.5"}`}
          >
            <UnnatiLogo size={38} className="shrink-0" />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-base font-bold tracking-tight text-ink">
                  {APP_NAME}
                </p>
                <p className="truncate text-[11px] text-ink-muted">
                  {APP_TAGLINE}
                </p>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {!collapsed && (
          <Link
            href="/me#growth-center"
            prefetch={true}
            className="flex items-center justify-between rounded-2xl border border-border-subtle bg-canvas px-3 py-2 text-xs transition hover:border-border-strong"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <span className="h-2 w-2 rounded-full bg-emerald" />
              Lv {levelInfo.level} · {levelInfo.name}
            </span>
            <span className="font-semibold tabular-nums text-ink-muted">
              {xpTotal} XP
            </span>
          </Link>
        )}
      </div>

      {/* Primary CTA */}
      <div className="px-3.5 pb-4">
        <button
          type="button"
          onClick={onOpenQuickCapture}
          title="Log Mood Check"
          className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-ink text-sm font-semibold text-canvas shadow-sm transition hover:opacity-92 active:scale-[0.98] ${
            collapsed ? "px-0" : "px-4"
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2.6} />
          {!collapsed && <span>Log Mood Check</span>}
        </button>
      </div>

      {/* Primary Nav Links */}
      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActiveRoute(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              title={collapsed ? label : undefined}
              className={`flex min-h-[44px] items-center rounded-2xl text-sm font-semibold transition ${
                collapsed ? "justify-center px-0" : "gap-3 px-3.5"
              } ${
                active
                  ? "bg-surface-muted text-ink"
                  : "text-ink-secondary hover:bg-canvas hover:text-ink"
              }`}
            >
              <Icon
                className={`h-[19px] w-[19px] shrink-0 ${
                  active ? "text-emerald" : ""
                }`}
                strokeWidth={active ? 2.3 : 1.9}
              />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Utility Row: i · ? · Privacy Blur · Theme */}
      <div className="border-t border-border-subtle px-3 py-3.5">
        <div
          className={`grid gap-1.5 ${
            collapsed ? "grid-cols-1" : "grid-cols-4"
          }`}
        >
          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="Page guide"
            title="Page guide"
            className="flex h-10 w-full items-center justify-center rounded-xl border border-border-subtle bg-canvas text-ink-secondary transition hover:text-ink"
          >
            <Info className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAsk}
            aria-label="Ask Unnati"
            title="Ask Unnati"
            className="flex h-10 w-full items-center justify-center rounded-xl border border-border-subtle bg-canvas text-indigo transition hover:bg-indigo-soft"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleBlur}
            aria-pressed={blurred}
            aria-label={blurred ? "Show private notes" : "Blur private notes"}
            title={blurred ? "Show private notes" : "Blur private notes"}
            className={`flex h-10 w-full items-center justify-center rounded-xl border transition ${
              blurred
                ? "border-indigo/30 bg-indigo-soft text-indigo"
                : "border-border-subtle bg-canvas text-ink-secondary hover:text-ink"
            }`}
          >
            {blurred ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
            className="flex h-10 w-full items-center justify-center rounded-xl border border-border-subtle bg-canvas text-ink-secondary transition hover:text-ink"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
