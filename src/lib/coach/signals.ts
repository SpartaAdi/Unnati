/** Phrase arithmetic: phrases have weights, "very" adds, "not" flips, and words after "but" count more. */
import {
  FEELING_WORDS,
  GOOD_WORDS,
  HANDLED_WORDS,
  HARD_WORDS,
  LESS,
  MORE,
  PATTERN_WORDS,
  PLACE_WORDS,
} from "./lexicon";
import { FEELINGS, type Feeling, type Pattern, type Place } from "./playbook";
import { type Phrase, phrases } from "./words";

const NOT = phrases(
  "not, no, never, without, hardly, isn't, wasn't, aren't, weren't, don't, didn't, doesn't, haven't, hasn't, won't, wouldn't, couldn't, can't, nahi, na, bina, नहीं, ना, बिना, neither, nor",
);
const BUT = phrases("but, however, although, still, yet, lekin, magar, par, phir bhi, लेकिन, मगर, पर, फिर भी");
const BEFORE_BUT = 0.6;
const AFTER_BUT = 1.6;
const ENOUGH = 1.5;

interface Hit {
  at: number;
  end: number;
  weight: number;
  /** "Not angry": the feeling is there in the words, but denied. */
  denied: boolean;
}

const places = (line: string, list: Phrase[]) =>
  list.flatMap(({ find }) => [...line.matchAll(find)].map((m) => ({ at: m.index, end: m.index + m[0].length })));

/** Room for a few words. Looking further back or ahead, for each phrase, would stop the app on a long text. */
const NEAR = 200;
/** The words just before, or just after, a place in the line. Stops at the end of the sentence. */
const before = (line: string, at: number, count: number) =>
  ` ${line.slice(Math.max(0, at - NEAR), at).split("|").at(-1)!.trim().split(" ").slice(-count).join(" ")} `;
const after = (line: string, end: number, count: number) =>
  ` ${line.slice(end, end + NEAR).split("|")[0].trim().split(" ").slice(0, count).join(" ")} `;
const has = (text: string, list: Phrase[]) => list.some(({ find }) => text.search(find) >= 0);
const HINDI_NOT = phrases("nahi, नहीं");

function hits(line: string, list: Phrase[], turn: number): Hit[] {
  const found: Hit[] = [];
  for (const { find, weight } of list) {
    for (const match of line.matchAll(find)) {
      const at = match.index;
      const end = at + match[0].length;
      // "Not fair" and "fair" are one finding, not two.
      const inside = found.find((h) => at < h.end && end > h.at);
      if (inside && inside.weight >= weight) continue;
      if (inside) found.splice(found.indexOf(inside), 1);
      const near = before(line, at, 3);
      const denied = (has(near, NOT) && !has(match[0].padEnd(match[0].length + 1).padStart(match[0].length + 2), NOT)) ||
        (has(after(line, end, 2), HINDI_NOT) && !/nahi|नहीं/.test(match[0]));
      const force = has(before(line, at, 2), MORE) ? 1.5 : has(before(line, at, 3), LESS) ? 0.6 : 1;
      const place = turn < 0 ? 1 : at < turn ? BEFORE_BUT : AFTER_BUT;
      found.push({ at, end, weight: weight * force * place, denied });
    }
  }
  return found;
}

const sum = (list: Hit[]) => list.reduce((total, h) => total + h.weight, 0);
const said = (list: Hit[]) => list.filter((h) => !h.denied);
const denied = (list: Hit[]) => list.filter((h) => h.denied);
const isGood = (feeling: Feeling) => (FEELINGS.good as readonly string[]).includes(feeling);

function top<K extends string>(scores: { key: K; score: number }[]): K | null {
  const best = scores.reduce<{ key: K; score: number } | null>((a, b) => (!a || b.score > a.score ? b : a), null);
  return best && best.score >= ENOUGH ? best.key : null;
}

export interface Signals {
  good: Record<string, number>;
  tough: Record<string, number>;
  patterns: Record<Pattern, number>;
  goodScore: number;
  /** Without the pattern scores. */
  toughScore: number;
  /** Signs that he met it well, and how much hard stuff came after the first one. */
  cues: number;
  later: number;
}

let last: { line: string; scores: Signals } | null = null;
/** The phrase lists' scores for one line of plain words. Asked three times in a row for each text, and worked out once. */
export function signals(line: string): Signals {
  if (last?.line !== line) last = { line, scores: scoresOf(line) };
  return last.scores;
}

function scoresOf(line: string): Signals {
  const turns = places(line, BUT);
  // The last "but" that has words on both sides.
  const turn = turns.filter((t) => t.at > 8 && line.length - t.end > 6).at(-1)?.at ?? -1;
  const feelings = FEELING_WORDS.map(({ key, phrases: list }) => ({ key, found: hits(line, list, turn) }));
  const patterns = PATTERN_WORDS.map(({ key, phrases: list }) => ({ key, found: hits(line, list, turn) }));
  const goodHits = hits(line, GOOD_WORDS, turn);
  const hardHits = hits(line, HARD_WORDS, turn);
  const cues = said(hits(line, HANDLED_WORDS, turn));
  const good = feelings.filter((f) => isGood(f.key));
  const tough = feelings.filter((f) => !isGood(f.key));
  const total = (list: { found: Hit[] }[], pick: (h: Hit[]) => Hit[]) =>
    list.reduce((n, { found }) => n + sum(pick(found)), 0);
  const scores = <K extends string>(list: { key: K; found: Hit[] }[]) =>
    Object.fromEntries(list.map(({ key, found }) => [key, sum(said(found))])) as Record<K, number>;
  const firstCue = Math.min(...cues.map((c) => c.at));
  return {
    good: scores(good),
    tough: scores(tough),
    patterns: scores(patterns),
    goodScore: total(good, said) + sum(said(goodHits)) + 0.5 * (total(tough, denied) + total(patterns, denied)),
    toughScore: total(tough, said) + sum(said(hardHits)) + total(good, denied) + sum(denied(goodHits)),
    cues: sum(cues) + (cues.length ? 0.5 * total(tough, denied) : 0),
    later: sum(
      [...tough, ...patterns.filter((p) => p.key === "replaying" || p.key === "held_back")]
        .flatMap(({ found }) => said(found))
        .filter((h) => h.at > firstCue),
    ),
  };
}

/** The highest score, if it is high enough to mean something. */
export const topOf = <K extends string>(scores: Record<K, number>): K | null =>
  top((Object.keys(scores) as K[]).map((key) => ({ key, score: scores[key] })));

export const placeOf = (line: string): Place | null =>
  top(PLACE_WORDS.map(({ key, phrases: list }) => ({ key, score: sum(hits(line, list, -1)) + 0.5 })));
