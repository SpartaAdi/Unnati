/** How often this device asked today, and how it went. No words, and gone after signing out. */
import type { LocalDate } from "../day";

const KEY = "unnati:gemini";
const MOST = 40;
/** The invented examples have their own count, so trying them never costs him a reply. */
const MOST_TRIES = 60;

interface Saved {
  day?: LocalDate;
  asked?: number;
  tried?: number;
  /** When Gemini last answered. */
  answered?: string;
  ok?: boolean;
  connected?: boolean;
  /** Which invented examples felt right, by their place in the list. */
  judged?: Record<number, boolean>;
}
const load = (): Saved => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
};
const store = (saved: Saved): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
};

/** Counts one request, or says that there are none left today. */
export function countAsk(day: LocalDate, example = false): boolean {
  const saved = load();
  const { asked = 0, tried = 0 } = saved.day === day ? saved : {};
  if (example ? tried >= MOST_TRIES : asked >= MOST) return false;
  return store({ ...saved, day, asked: example ? asked : asked + 1, tried: example ? tried + 1 : tried });
}

export function noteAnswer(result: "ok" | "failed" | "no_key", now = new Date()): void {
  const saved = load();
  store({
    ...saved,
    ok: result === "ok",
    ...(result === "ok" && { answered: now.toISOString(), connected: true }),
    ...(result === "no_key" && { connected: false }),
  });
}

export interface Meter {
  /** The last answer, and whether the latest try got one. */
  last: { at: string; ok: boolean } | null;
  connected: boolean;
}
export function meter(): Meter {
  const { answered, ok = false, connected = false } = load();
  return { last: answered ? { at: answered, ok } : null, connected };
}

export const judged = (): Record<number, boolean> => load().judged ?? {};
export function judge(example: number, right: boolean): void {
  store({ ...load(), judged: { ...judged(), [example]: right } });
}
export function judgeAgain(): void {
  store({ ...load(), judged: {} });
}

export function clearMeter(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either.
  }
}
