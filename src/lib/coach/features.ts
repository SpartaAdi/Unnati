import { PATTERN_KEYS } from "./playbook";
import { signals } from "./signals";
import type { Kind } from "./weights";
import { plain } from "./words";

const CAP = 9;

/**
 * What the word weights look at: words, pairs of words, pieces of words (so "nahi", "nhi" and "nahin"
 * share most of theirs), and the phrase lists' scores. The same list is used for training and on the device.
 */
export function featuresOf(text: string): Map<string, number> {
  const line = plain(text);
  const words = line.trim().split(" ");
  const names = new Set<string>();
  words.forEach((word, i) => {
    if (word === "|") return;
    names.add(word);
    const next = words[i + 1];
    if (next && next !== "|") names.add(`${word} ${next}`);
    const letters = [...`_${word}_`];
    for (let size = 3; size <= 5; size++)
      for (let at = 0; at + size <= letters.length; at++) names.add(`~${letters.slice(at, at + size).join("")}`);
  });
  const each = names.size ? 1 / Math.sqrt(names.size) : 0;
  const found = new Map<string, number>([...names].map((name) => [name, each]));

  const s = signals(line);
  const add = (name: string, score: number) => score && found.set(`=${name}`, Math.min(score, CAP) / CAP);
  for (const [name, score] of [...Object.entries(s.good), ...Object.entries(s.tough), ...Object.entries(s.patterns)])
    add(name, score);
  add("good", s.goodScore);
  add("hard", s.toughScore);
  add("cues", s.cues);
  add("later", s.later);
  return found;
}

const PULL = 0.8;

/** Where the odds start, before any word weight: what the phrase lists alone would say. */
export function startOf(text: string): Map<Kind, number> {
  const s = signals(plain(text));
  const pull = (score: number) => PULL * Math.min(score, CAP);
  const hard = Math.max(...Object.values(s.patterns));
  return new Map<Kind, number>([
    ...PATTERN_KEYS.map((key) => [key, pull(s.toughScore) + pull(s.patterns[key])] as const),
    ["tough", pull(s.toughScore)],
    ["good", pull(s.goodScore)],
    ["handled", pull(s.cues) + pull(hard) / 2],
  ]);
}
