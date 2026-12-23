import { FEATURES, SCALE, WEIGHTS } from "./weights.data";
import { PATTERN_KEYS } from "./playbook";

/** What an entry can be: hard (about one of the ten, or something else), good, hard but handled well, or neither. */
export const KINDS = [...PATTERN_KEYS, "tough", "good", "handled", "none"] as const;
export type Kind = (typeof KINDS)[number];

export interface Weights {
  /** For each feature, its place in `rows`. */
  index: Map<string, number>;
  /** One row per feature (the first is the starting point), one number per kind. */
  rows: ArrayLike<number>;
  scale: number;
}

export function kindsOf(features: Map<string, number>, { index, rows, scale }: Weights, start: Map<Kind, number>) {
  const scores = KINDS.map((kind, k) => rows[k] * scale + (start.get(kind) ?? 0));
  for (const [name, value] of features) {
    const at = index.get(name);
    if (at === undefined) continue;
    for (let k = 0; k < KINDS.length; k++) scores[k] += rows[(at + 1) * KINDS.length + k] * scale * value;
  }
  const top = Math.max(...scores);
  const odds = scores.map((s) => Math.exp(s - top));
  const all = odds.reduce((a, b) => a + b, 0);
  return Object.fromEntries(KINDS.map((kind, k) => [kind, odds[k] / all])) as Record<Kind, number>;
}

let loaded: Weights | undefined;
/** Unpacked once, on first use. */
export function weights(): Weights {
  loaded ??= {
    index: new Map(FEATURES.split("\n").map((name, i) => [name, i])),
    rows: Int8Array.from(atob(WEIGHTS), (c) => c.charCodeAt(0)),
    scale: SCALE,
  };
  return loaded;
}
