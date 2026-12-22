import { TABS } from "@/lib/tabs";
import { SyncLine } from "./sync-line";
import { TabLink } from "./tab-link";

export function Sidebar() {
  return (
    <div
      data-testid="sidebar"
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-soft px-5 py-8 lg:flex"
    >
      <p className="px-3.5 text-[26px] font-bold leading-tight">
        Unnati{" "}
        <span lang="hi" className="text-xl font-medium text-muted">
          उन्नति
        </span>
      </p>
      <nav aria-label="Main" className="mt-8 flex flex-col gap-2">
        {TABS.map((tab) => (
          <TabLink
            key={tab}
            to={tab}
            className="flex min-h-11 items-center gap-3 rounded-3xl px-3.5 font-semibold text-muted aria-[current=page]:bg-soft aria-[current=page]:text-ink"
          />
        ))}
      </nav>
      <SyncLine className="mt-auto px-3.5 pt-6" />
    </div>
  );
}
