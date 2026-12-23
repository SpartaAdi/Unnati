import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { read } from "@/lib/coach/read";

interface Question {
  text: string;
  side: "good" | "tough" | "none";
  pattern: string | null;
  also?: string[];
}

/** 120 invented entries that the reader never learned from. Never move any into examples.jsonl. */
it("still reads entries it has never seen as well as it did", () => {
  const exam: Question[] = readFileSync("tools/reader/exam.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const score = { right: 0, opposite: 0, pattern: 0, wrong: 0, close: 0, tough: 0 };
  for (const { text, side, pattern, also = [] } of exam) {
    const seen = read(text);
    if ((seen.side ?? "none") === side) score.right++;
    else if (seen.side && side !== "none") score.opposite++;
    if (side !== "tough" || !pattern) continue;
    score.tough++;
    const fits = [pattern, ...also];
    // He says how it felt with the button that saves, so that part is never a guess.
    const { pattern: found } = read(text, { felt: "tough" });
    if (found) score[fits.includes(found) ? "pattern" : "wrong"]++;
    if (seen.maybe.slice(0, 3).some((p) => fits.includes(p))) score.close++;
  }
  console.log(JSON.stringify(score));
  expect(score.right / exam.length).toBeGreaterThan(0.7);
  expect(score.opposite / exam.length).toBeLessThan(0.18);
  expect(score.pattern / score.tough).toBeGreaterThan(0.6);
  expect(score.wrong / score.tough).toBeLessThan(0.15);
  expect(score.close / score.tough).toBeGreaterThan(0.7);
});
