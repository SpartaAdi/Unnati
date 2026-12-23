import { expect, it } from "vitest";
import { questionFor, QUESTIONS } from "@/lib/coach/questions";
import { soundsUnsafe } from "@/lib/coach/safety";
import { addDays } from "@/lib/day";

it("has a new question every day for a month, the same all day", () => {
  const month = Array.from({ length: 30 }, (_, i) => questionFor(addDays("2026-12-20", i)));
  expect(new Set(month).size).toBe(30);
  expect(QUESTIONS).toHaveLength(30);
  expect(questionFor("2026-12-20")).toBe(questionFor("2026-12-20"));
});

it("asks short, open questions, and never about his childhood", () => {
  for (const question of QUESTIONS) {
    expect(question).toMatch(/^[A-Z].*\?$/);
    expect(question.length, question).toBeLessThanOrEqual(110);
    expect(question).not.toMatch(/^(Do|Did|Are|Is|Can|Have|Will) /);
    expect(question).not.toMatch(/child|parent|father|mother|trauma|—|–/i);
    expect(soundsUnsafe(question)).toBe(false);
  }
});
