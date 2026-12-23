/**
 * Teaches the reader which words go with which kind of entry: softmax regression on invented examples.
 * Run with `npm run reader`. It scores itself on examples it did not learn from, then writes
 * src/lib/coach/weights.data.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { featuresOf, startOf } from "@/lib/coach/features";
import { type Kind, KINDS, kindsOf, type Weights } from "@/lib/coach/weights";

interface Example {
  text: string;
  side: "good" | "tough" | "none";
  pattern: string | null;
  handled: boolean;
}
const KEEP = 4000;
const DECAY = 0.1;
const ROUNDS = 220;
const K = KINDS.length;

const kind = (e: Example): Kind =>
  e.side === "none" ? "none" : e.handled ? "handled" : e.side === "good" ? "good" : ((e.pattern ?? "tough") as Kind);

function fit(rows: Map<string, number>[], starts: Float64Array[], kinds: number[], names: string[]) {
  const index = new Map(names.map((name, i) => [name, i]));
  // Flat arrays: entry i has the features at[start[i]] to at[start[i + 1]].
  const start = [0];
  const at: number[] = [];
  const value: number[] = [];
  for (const row of rows) {
    at.push(0);
    value.push(1);
    for (const [name, v] of row) {
      const f = index.get(name);
      if (f === undefined) continue;
      at.push((f + 1) * K);
      value.push(v);
    }
    start.push(at.length);
  }
  const place = Int32Array.from(at);
  const amount = Float64Array.from(value);
  const w = new Float64Array((names.length + 1) * K);
  const speed = new Float64Array(w.length);
  const size = new Float64Array(w.length);
  const slope = new Float64Array(w.length);
  const s = new Float64Array(K);
  for (let round = 1; round <= ROUNDS; round++) {
    slope.fill(0);
    for (let i = 0; i < rows.length; i++) {
      s.set(starts[i]);
      for (let n = start[i]; n < start[i + 1]; n++) for (let k = 0; k < K; k++) s[k] += w[place[n] + k] * amount[n];
      const top = Math.max(...s);
      let all = 0;
      for (let k = 0; k < K; k++) all += s[k] = Math.exp(s[k] - top);
      for (let k = 0; k < K; k++) s[k] = s[k] / all - +(k === kinds[i]);
      for (let n = start[i]; n < start[i + 1]; n++) for (let k = 0; k < K; k++) slope[place[n] + k] += s[k] * amount[n];
    }
    for (let j = 0; j < w.length; j++) {
      const g = slope[j] + (j >= K ? DECAY * w[j] : 0);
      speed[j] = 0.9 * speed[j] + 0.1 * g;
      size[j] = 0.999 * size[j] + 0.001 * g * g;
      const step = speed[j] / (1 - 0.9 ** round) / (Math.sqrt(size[j] / (1 - 0.999 ** round)) + 1e-8);
      w[j] -= 0.15 * (1 - round / (ROUNDS + 1)) * step;
    }
  }
  return { index, w };
}

function train(examples: Example[]): Weights & { names: string[] } {
  const rows = examples.map((e) => featuresOf(e.text));
  const starts = examples.map((e) => {
    const start = startOf(e.text);
    return Float64Array.from(KINDS, (k) => start.get(k) ?? 0);
  });
  const kinds = examples.map((e) => KINDS.indexOf(kind(e)));
  const counts = new Map<string, number>();
  for (const row of rows) for (const name of row.keys()) counts.set(name, (counts.get(name) ?? 0) + 1);
  const all = [...counts].filter(([, n]) => n > 1).map(([name]) => name);
  // Learn once with everything, keep what mattered, and learn again with only that.
  const first = fit(rows, starts, kinds, all).w;
  const weight = all.map((_, f) => Math.max(...first.subarray((f + 1) * K, (f + 2) * K).map(Math.abs)));
  const names = all
    .map((name, f) => ({ name, weight: weight[f] }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, KEEP)
    .map((f) => f.name)
    .sort();
  const { index, w } = fit(rows, starts, kinds, names);
  const scale = Math.max(...w.map(Math.abs)) / 127;
  return { names, index, rows: Int8Array.from(w, (x) => Math.round(x / scale)), scale };
}

const examples: Example[] = readFileSync("tools/reader/examples.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));

it.concurrent("scores on examples it has not seen", async () => {
  const model = train(examples.filter((_, i) => i % 6));
  const rest = examples.filter((_, i) => i % 6 === 0);
  const right = rest.filter((e) => {
    const odds = kindsOf(featuresOf(e.text), model, startOf(e.text));
    const best = KINDS.reduce((a, b) => (odds[b] > odds[a] ? b : a));
    const side = best === "none" ? "none" : best === "good" || best === "handled" ? "good" : "tough";
    return side === e.side;
  });
  console.log(`right side on unseen invented examples: ${Math.round((100 * right.length) / rest.length)}% of ${rest.length}`);
  expect(right.length / rest.length).toBeGreaterThan(0.65);
});

it.concurrent("writes the weights", async () => {
  const model = train(examples);
  const bytes = Buffer.from(Int8Array.from(model.rows).buffer).toString("base64");
  writeFileSync(
    "src/lib/coach/weights.data.ts",
    `// Written by \`npm run reader\`. Do not edit by hand.\nexport const SCALE = ${model.scale};\nexport const FEATURES = ${JSON.stringify(model.names.join("\n"))};\nexport const WEIGHTS =\n  ${JSON.stringify(bytes)};\n`,
  );
});
