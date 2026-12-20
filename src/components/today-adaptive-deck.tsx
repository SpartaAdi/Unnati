"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Sparkles } from "lucide-react";

export interface AdaptiveItem {
  id: "morning_read" | "morning_question" | "workday_focus" | "evening_checkin";
  label: string;
  subtitle: string;
  doneLabel: string;
  completed?: boolean;
  content: ReactNode;
}

interface TodayAdaptiveDeckProps {
  items: AdaptiveItem[];
  showWelcomeBack: boolean;
}

type DayPeriod = "morning" | "workday" | "evening";

function getClientPeriod(): DayPeriod {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 18) return "workday";
  return "evening";
}

const DEFAULT_FOCUS_BY_PERIOD: Record<DayPeriod, AdaptiveItem["id"][]> = {
  morning: ["morning_read", "morning_question", "workday_focus", "evening_checkin"],
  workday: ["workday_focus", "morning_read", "morning_question", "evening_checkin"],
  evening: ["evening_checkin", "workday_focus", "morning_read", "morning_question"],
};

const emptySubscribe = () => () => {};

export function TodayAdaptiveDeck({
  items,
  showWelcomeBack,
}: TodayAdaptiveDeckProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const period: DayPeriod = mounted ? getClientPeriod() : "workday";
  const [selectedId, setSelectedId] = useState<AdaptiveItem["id"] | null>(null);

  const order = DEFAULT_FOCUS_BY_PERIOD[period];
  const sorted = [...items].sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
  );

  // Pick a single default expanded item: first incomplete item in the period's priority order.
  const firstIncomplete = sorted.find((item) => !item.completed);
  const activeId =
    selectedId && items.some((i) => i.id === selectedId)
      ? selectedId
      : firstIncomplete?.id ?? null;

  const activeItem = sorted.find((i) => i.id === activeId) ?? null;
  const completedPills = sorted.filter(
    (item) => item.completed && item.id !== activeId,
  );
  const quietRows = sorted.filter(
    (item) => !item.completed && item.id !== activeId,
  );

  const handleSelect = (id: AdaptiveItem["id"]) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-3">
      {showWelcomeBack && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber/25 bg-amber-soft px-4 py-3">
          <Sparkles className="h-4 w-4 shrink-0 text-amber" />
          <p className="text-xs font-medium text-ink">
            Welcome back — pick up right here. Grace Days had your back.
          </p>
        </div>
      )}

      {/* Single Expanded Focus Card */}
      <AnimatePresence mode="wait">
        {activeItem && (
          <motion.div
            key={activeItem.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeItem.content}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiet 1-line expandable rows for other remaining habits */}
      {quietRows.length > 0 && (
        <div className="space-y-2 pt-1">
          {quietRows.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="bento-card flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:scale-[0.99]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {item.label}
                </p>
                <p className="truncate text-xs text-ink-muted">{item.subtitle}</p>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
            </button>
          ))}
        </div>
      )}

      {/* Slim emerald check pills for completed habits */}
      {completedPills.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {completedPills.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-emerald-soft px-4 text-xs font-semibold text-emerald transition active:scale-95"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
              {item.doneLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
