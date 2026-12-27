/** How often this device asked today, and how it went. No words, and gone after signing out. */
import type { LocalDate } from "../day";
import type { Ai } from "../records";

const KEY = "unnati:gemini";
const MOST = 40;
/** The invented examples have their own count, so trying them never costs him a reply. */
const MOST_TRIES = 60;

interface Saved {
  day?: LocalDate;
  asked?: number;
  tried?: number;
  /** How it went with each AI. */
  ais?: Meter;
  /** Which invented examples felt right, by their place in the list. */
  judged?: Record<number, boolean>;
  /** Entries of this device whose reply has not come yet. */
  waiting?: Record<string, Waiting>;
  /** The tries for the weekly review of one Sunday. */
  week?: { sunday: LocalDate; tries: number; at: string };
  /** The tries in the morning for one set of entries. */
  card?: { entries: string; tries: number; at: string };
  /** The AI saw danger, and he has not seen the help page yet. */
  owed?: boolean;
}
export interface Waiting {
  /** When it was written. */
  at: string;
  tries: number;
  /** Asked only whether someone is in danger. */
  dangerOnly?: true;
}
const MOST_ASKS = 3;
const LATEST_MS = 12 * 60 * 60_000;
const HOUR_MS = 60 * 60_000;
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

export interface Seen {
  /** When it last answered. */
  at?: string;
  /** Whether the latest try got an answer. */
  ok: boolean;
  connected: boolean;
}
export type Meter = Partial<Record<Ai, Seen>>;
export const meter = (): Meter => load().ais ?? {};

export function noteAnswer(ai: Ai, result: "ok" | "failed" | "empty" | "no_key", now = new Date()): void {
  const saved = load();
  const before = saved.ais?.[ai];
  const seen: Seen = {
    ...before,
    ok: result === "ok",
    connected: result === "ok" || result === "empty" || (result === "failed" && !!before?.connected),
    ...(result === "ok" && { at: now.toISOString() }),
  };
  store({ ...saved, ais: { ...saved.ais, [ai]: seen } });
}

export const judged = (): Record<number, boolean> => load().judged ?? {};
export function judge(example: number, right: boolean): void {
  store({ ...load(), judged: { ...judged(), [example]: right } });
}
export function judgeAgain(): void {
  store({ ...load(), judged: {} });
}

/** The ones worth asking about: at most three times in all, and within 12 hours. */
export function waitingReplies(now = new Date()): Record<string, Waiting> {
  return Object.fromEntries(
    Object.entries(load().waiting ?? {}).filter(([, w]) => w.tries < MOST_ASKS && now.getTime() - Date.parse(w.at) <= LATEST_MS),
  );
}
export function addWaiting(id: string, { now = new Date(), dangerOnly = false } = {}): void {
  const waiting = { ...waitingReplies(now), [id]: { at: now.toISOString(), tries: 0, ...(dangerOnly && { dangerOnly }) } };
  store({ ...load(), waiting: waiting as Record<string, Waiting> });
}
export function tried(id: string): void {
  const saved = load();
  const one = saved.waiting?.[id];
  if (one) store({ ...saved, waiting: { ...saved.waiting, [id]: { ...one, tries: one.tries + 1 } } });
}
export function dropWaiting(id: string): void {
  const saved = load();
  if (!saved.waiting?.[id]) return;
  store({ ...saved, waiting: Object.fromEntries(Object.entries(saved.waiting).filter(([key]) => key !== id)) });
}

/** Notes a try for the weekly review, at most three for one Sunday and an hour apart. False means: not now. */
export function mayAskWeek(sunday: LocalDate, now = new Date()): boolean {
  const saved = load();
  const before = saved.week?.sunday === sunday ? saved.week : null;
  if (before && (before.tries >= MOST_ASKS || now.getTime() - Date.parse(before.at) < HOUR_MS)) return false;
  return store({ ...saved, week: { sunday, tries: (before?.tries ?? 0) + 1, at: now.toISOString() } });
}

const CARD_GAP_MS = 10 * 60_000;
/** Whether the morning may ask about these entries: at most three times, ten minutes apart. */
export function mayAskCard(entries: string, now = new Date()): boolean {
  const before = load().card;
  return before?.entries !== entries || (before.tries < MOST_ASKS && now.getTime() - Date.parse(before.at) >= CARD_GAP_MS);
}
export function noteCard(entries: string, now = new Date()): boolean {
  const saved = load();
  const tries = saved.card?.entries === entries ? saved.card.tries : 0;
  return store({ ...saved, card: { entries, tries: tries + 1, at: now.toISOString() } });
}

export const helpOwed = (): boolean => !!load().owed;
export function oweHelp(owed: boolean): void {
  store({ ...load(), owed });
}
