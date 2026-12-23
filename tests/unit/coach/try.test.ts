import { expect, it } from "vitest";
import { readAsk } from "@/lib/coach/asks";
import { hide } from "@/lib/coach/hide";
import { exampleAsk } from "@/lib/coach/material";
import { soundsUnsafe } from "@/lib/coach/safety";
import { TRY } from "@/lib/coach/try.data";

it("has 20 hard and 10 good ones, some of them in Hindi script", () => {
  expect(TRY.map((t) => t.side).filter((s) => s === "tough")).toHaveLength(20);
  expect(TRY.filter((t) => t.side === "good")).toHaveLength(10);
  expect(TRY.filter((t) => /\p{Script=Devanagari}/u.test(t.text))).toHaveLength(3);
  expect(new Set(TRY.map((t) => t.text)).size).toBe(30);
});

it.each(TRY)("can be asked, with nobody's name in it: $text", (example) => {
  expect(soundsUnsafe(example.text)).toBe(false);
  const ask = exampleAsk(example);
  expect(readAsk(JSON.parse(JSON.stringify(ask)))).toEqual(ask);
  expect(ask.known).toMatchObject({ digest: { good: 0, tough: 0, open: 0 }, plan: [], missed: [], practice: null });
  expect(hide([ask.text], []).texts[0]).not.toMatch(/Rakesh|Vivek|Meera|Nidhi|\bDev\b|Anil/i);
});
