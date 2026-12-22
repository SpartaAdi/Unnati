export const TABS = ["today", "blueprint", "trends", "me"] as const;
export type Tab = (typeof TABS)[number];

export const TAB_LABELS: Record<Tab, string> = {
  today: "Today",
  blueprint: "Blueprint",
  trends: "Trends",
  me: "Me",
};

/** "/" and "/pulse" both open on Today. */
export function tabFromPath(path: string): Tab {
  const name = path.split("/")[1];
  return TABS.find((t) => t === name) ?? "today";
}
