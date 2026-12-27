"use client";

import { Button } from "@/components/ui/button";
import { useWrite } from "@/features/write/write-provider";
import { TABS } from "@/lib/tabs";
import { Icon } from "./icons";
import { SyncLine } from "./sync-line";
import { TabLink } from "./tab-link";

export function Sidebar() {
  const { open } = useWrite();
  return (
    <div
      data-testid="sidebar"
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-line px-5 py-8 lg:flex"
    >
      <p className="px-3.5 font-his text-[26px] font-semibold leading-tight">
        Unnati{" "}
        <span lang="hi" className="text-xl font-medium text-muted">
          उन्नति
        </span>
      </p>
      <Button onClick={() => open({ kind: "write" })} title="Press N" aria-keyshortcuts="n" className="mt-8 gap-2 px-4">
        <Icon name="plus" size={20} />
        Write
      </Button>
      <nav aria-label="Main" className="mt-6 flex flex-col gap-2">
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
