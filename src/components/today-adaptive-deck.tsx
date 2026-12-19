"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";

interface AdaptiveItem {
  id: "morning_read" | "morning_question" | "daily_rule" | "mood_block" | "evening_checkin";
  label: string;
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

const ORDER_BY_PERIOD: Record<DayPeriod, AdaptiveItem["id"][]> = {
  morning: [
    "morning_read",
    "morning_question",
    "daily_rule",
    "mood_block",
    "evening_checkin",
  ],
  workday: [
    "daily_rule",
    "mood_block",
    "morning_read",
    "morning_question",
    "evening_checkin",
  ],
  evening: [
    "evening_checkin",
    "daily_rule",
    "mood_block",
    "morning_read",
    "morning_question",
  ],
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
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const order = ORDER_BY_PERIOD[period];
  const sorted = [...items].sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
  );

  // Move collapsed completed items below active items for calm focus
  const active = sorted.filter((item) => !item.completed || expandedIds.includes(item.id));
  const collapsed = sorted.filter((item) => item.completed && !expandedIds.includes(item.id));

  return (
    <div className="space-y-4">
      {showWelcomeBack && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber/25 bg-amber-soft px-4 py-3">
          <Sparkles className="h-4 w-4 shrink-0 text-amber" />
          <p className="text-xs font-medium text-ink">
            Welcome back — pick up right here. Zero guilt, Grace Days had your
            back.
          </p>
        </div>
      )}

      {collapsed.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {collapsed.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleExpand(item.id)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-soft px-3.5 text-xs font-semibold text-emerald transition active:scale-95"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
              {item.label}
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>
          ))}
        </div>
      )}

      {active.map((item) => (
        <div key={item.id}>{item.content}</div>
      ))}
    </div>
  );
}
