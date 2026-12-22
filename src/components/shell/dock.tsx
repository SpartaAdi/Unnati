"use client";

import { TABS } from "@/lib/tabs";
import { Icon } from "./icons";
import { useQuickActions } from "./quick-actions";
import { SyncLine } from "./sync-line";
import { TabLink } from "./tab-link";

const link =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold text-muted aria-[current=page]:text-ink";

export function Dock() {
  // One action opens straight away. A second one will need a small menu here.
  const [action] = useQuickActions();
  return (
    <div
      data-testid="dock"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-soft bg-ground px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 lg:hidden"
    >
      <SyncLine className="px-3 pb-1 text-center" />
      <nav aria-label="Main" className="flex">
        {TABS.slice(0, 2).map((tab) => (
          <TabLink key={tab} to={tab} className={link} />
        ))}
        <button
          type="button"
          aria-label={action.label}
          onClick={action.open}
          className="mx-1 flex size-14 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-transform active:scale-95"
        >
          <Icon name="plus" size={28} />
        </button>
        {TABS.slice(2).map((tab) => (
          <TabLink key={tab} to={tab} className={link} />
        ))}
      </nav>
    </div>
  );
}
