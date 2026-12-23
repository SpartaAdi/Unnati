"use client";

import { useWrite } from "@/features/write/write-provider";
import { TABS } from "@/lib/tabs";
import { Icon } from "./icons";
import { SyncLine } from "./sync-line";
import { TabLink } from "./tab-link";

/** See-through, so the page stays in view behind it. */
const GLASS = "border border-ink/10 bg-ground/80 backdrop-blur-xl backdrop-saturate-150";

export function Dock() {
  const { open } = useWrite();
  return (
    <div
      data-testid="dock"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden [&>*>*]:pointer-events-auto"
    >
      <div className="flex justify-center empty:hidden">
        <SyncLine className={`mb-2 rounded-full px-4 py-1 ${GLASS}`} />
      </div>
      <div className="mx-auto flex max-w-md items-center gap-3">
        <nav aria-label="Main" className={`flex flex-1 rounded-full p-1.5 ${GLASS}`}>
          {TABS.map((tab) => (
            <TabLink
              key={tab}
              to={tab}
              className="flex min-h-13 flex-1 flex-col items-center justify-center rounded-full text-[13px] font-semibold leading-tight text-muted transition-colors aria-[current=page]:bg-ink/8 aria-[current=page]:text-ink"
            />
          ))}
        </nav>
        <button
          type="button"
          aria-label="Write"
          onClick={() => open({ kind: "write" })}
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-transform active:scale-95"
        >
          <Icon name="plus" size={28} />
        </button>
      </div>
    </div>
  );
}
