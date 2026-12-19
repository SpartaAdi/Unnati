export interface OfflinePulseItem {
  id: string;
  valence: "positive" | "negative";
  emotion: string;
  trigger_tag: string | null;
  note: string | null;
  created_at: string;
}

const STORAGE_KEY = "unnati_offline_queue";

export function getOfflineQueue(): OfflinePulseItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflinePulseItem[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflinePulse(
  item: Omit<OfflinePulseItem, "id" | "created_at">,
): OfflinePulseItem {
  const full: OfflinePulseItem = {
    ...item,
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    const next = [...getOfflineQueue(), full];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  return full;
}

export function saveOfflineQueue(items: OfflinePulseItem[]) {
  if (typeof window === "undefined") return;
  if (items.length === 0) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}
