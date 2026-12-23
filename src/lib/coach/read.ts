/**
 * Works out what someone's words are about, with arithmetic only. Every word, piece of a word and known
 * phrase has a weight for each kind of entry; the weights are added up into odds. When the odds are not
 * clear it says so, and the app asks. Nothing leaves the device.
 */
import { featuresOf, startOf } from "./features";
import type { RecordOf } from "../records";
import { type Feeling, isPattern, type Pattern, PATTERN_KEYS, type Place, PLAYBOOK, type Side } from "./playbook";
import { placeOf, type Signals, signals, topOf } from "./signals";
import { kindsOf, weights } from "./weights";
import { plain } from "./words";

export interface Reading {
  side: Side | null;
  feeling: Feeling | null;
  pattern: Pattern | null;
  place: Place | null;
  /** 1 a little, 2 clearly, 3 strongly. */
  strength: 1 | 2 | 3;
  /** Something hard happened, and he met it well. */
  handled: boolean;
  /** Every pattern, the likeliest first, to choose from when `pattern` is null or wrong. */
  maybe: Pattern[];
}
/** An earlier entry, and what he himself said it was about. The app's own guesses never count as proof. */
export interface Past {
  note: string | null;
  pattern: Pattern;
}

/** What he said his other entries were about, so names and meetings start to mean something. */
export const pastOf = (checks: RecordOf<"mood_checks">[], except?: string): Past[] =>
  checks
    .filter((c) => c.side === "tough" && c.note && !c.is_private && c.id !== except && c.review?.told)
    .flatMap(({ note, review }): Past[] => (isPattern(review?.pattern) ? [{ note, pattern: review.pattern }] : []))
    .slice(-200);

/** Below these odds it asks instead of guessing. */
const SURE_SIDE = 0.6;
const SURE_PATTERN = 0.35;
/** What a name or a word only he uses adds, and the most that such words add together. */
const PER_WORD = 2.5;
const MOST_LEARNED = 5;
/** His own answer for the same words. More than any word weight can outvote. */
const HIS_ANSWER = 50;

const wordsIn = (note: string) => new Set(plain(note).split(" ").filter((w) => [...w].length >= 4));

/** What he taught it: his latest answer for nearly the same words, and names that keep coming with one pattern. */
function learned(text: string, past: Past[]): Map<Pattern, number> {
  const scores = new Map<Pattern, number>();
  const mine = wordsIn(text);
  if (!mine.size || !past.length) return scores;
  const told = past.map(({ note, pattern }) => ({ pattern, words: wordsIn(note ?? "") }));
  const same = told.findLast(({ words }) => {
    const shared = [...words].filter((w) => mine.has(w)).length;
    return shared >= 0.8 * words.size && shared >= 0.6 * mine.size;
  });
  if (same) return scores.set(same.pattern, HIS_ANSWER);
  const total = new Map<Pattern, number>();
  for (const { pattern } of told) total.set(pattern, (total.get(pattern) ?? 0) + 1);
  /** How often this many in a row would be about `pattern` by chance. Low only for a word that means something. */
  const chance = (pattern: Pattern, count: number) =>
    ((total.get(pattern)! + 1) / (told.length + PATTERN_KEYS.length)) ** count;
  for (const word of mine) {
    // Everyday words already have their weights. Counting them again would drown out everything else.
    if (weights().index.has(word)) continue;
    const times = told.filter((t) => t.words.has(word));
    const counts = new Map<Pattern, number>();
    for (const { pattern } of times) counts.set(pattern, (counts.get(pattern) ?? 0) + 1);
    for (const [pattern, count] of counts) {
      if (count >= 2 && count / times.length >= 0.6 && chance(pattern, count) < 0.1)
        scores.set(pattern, Math.min(MOST_LEARNED, (scores.get(pattern) ?? 0) + PER_WORD));
    }
  }
  return scores;
}

const force = (s: Signals) => s.toughScore + Math.max(...Object.values(s.patterns));

/** The odds are close, but every phrase it knows points the same way. */
const oneSided = (good: number, tough: number): Side | null =>
  Math.max(good, tough) < 1.5 || Math.min(good, tough) > 0.3 * Math.max(good, tough)
    ? null
    : good > tough
      ? "good"
      : "tough";

/** `felt` is what he said it was, good or tough. Without it, the side is a guess. */
export function read(text: string, { felt = null, past = [] }: { felt?: Side | null; past?: Past[] } = {}): Reading {
  const line = plain(text);
  const s = signals(line);
  const start = startOf(text);
  for (const [key, more] of learned(text, past)) start.set(key, start.get(key)! + more);
  const odds = kindsOf(featuresOf(text), weights(), start);
  const tough = odds.tough + PATTERN_KEYS.reduce((n, key) => n + odds[key], 0);
  const good = odds.good + odds.handled;
  const side: Side | null =
    felt ??
    (Math.max(good, tough) >= SURE_SIDE ? (good > tough ? "good" : "tough") : oneSided(s.goodScore, force(s)));
  const handled = side === "good" && odds.handled > odds.good;

  const maybe = [...PATTERN_KEYS].sort((a, b) => odds[b] - odds[a]);
  const known = topOf(s.patterns);
  const likely = odds[maybe[0]] / tough >= SURE_PATTERN ? maybe[0] : known;
  const pattern = handled ? (known ?? maybe[0]) : side === "tough" ? likely : null;
  const named = side && (topOf(side === "good" ? s.good : s.tough) as Feeling | null);
  const strength = side === "good" ? s.goodScore : force(s);
  return {
    side,
    feeling: named ?? (side === "tough" && pattern ? PLAYBOOK[pattern].feeling : null),
    pattern,
    place: placeOf(line),
    strength: strength >= 9 ? 3 : strength >= 2 ? 2 : 1,
    handled,
    maybe,
  };
}
