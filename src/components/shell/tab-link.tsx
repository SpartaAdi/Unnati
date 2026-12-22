"use client";

import { TAB_LABELS, type Tab } from "@/lib/tabs";
import { Icon } from "./icons";
import { useTab } from "./tab-context";

export function TabLink({ to, className }: { to: Tab; className: string }) {
  const { tab, go } = useTab();
  return (
    <a
      href={`/${to}`}
      aria-current={tab === to ? "page" : undefined}
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        go(to);
      }}
    >
      <Icon name={to} />
      <span>{TAB_LABELS[to]}</span>
    </a>
  );
}
