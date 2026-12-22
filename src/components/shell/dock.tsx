import { TABS } from "@/lib/tabs";
import { TabLink } from "./tab-link";

export function Dock() {
  return (
    <nav
      data-testid="dock"
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-soft bg-ground px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 lg:hidden"
    >
      {TABS.map((tab) => (
        <TabLink
          key={tab}
          to={tab}
          className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold text-muted aria-[current=page]:text-ink"
        />
      ))}
    </nav>
  );
}
