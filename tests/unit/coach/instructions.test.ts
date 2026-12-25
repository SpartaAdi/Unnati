import { expect, it } from "vitest";
import { ACTIVITIES, ACTIVITY_KEYS } from "@/lib/coach/activities";
import type { AskOf } from "@/lib/coach/asks";
import { inputFor, instructionsFor } from "@/lib/server/instructions";
import { ASKS } from "./ask-samples";

const line = (when: string, text: string) => ({ when, side: "tough" as const, feeling: null, text });
const evening = (...lines: AskOf<"evening">["lines"]) => inputFor({ ...ASKS.evening, lines });

it("keeps the last two days apart from the two weeks before", () => {
  const input = evening(line("today, night", "One"), line("yesterday, morning", "Two"), line("2 days ago, night", "Three"), line("13 days ago, night", "Four"));
  const [near, far] = ["Today and yesterday. These decide", "Earlier. Background only"].map((title) => input.indexOf(title));
  const at = ["One", "Two", "Three", "Four"].map((text) => input.indexOf(text));
  expect(near).toBeGreaterThanOrEqual(0);
  expect([near, at[0], at[1], far, at[2], at[3]]).toEqual([near, at[0], at[1], far, at[2], at[3]].toSorted((a, b) => a - b));
});

it("says so when there is nothing from the last two days, or nothing before", () => {
  expect(evening(line("3 days ago, night", "Three"))).toContain("Nothing from today and yesterday");
  expect(evening(line("today, night", "One"))).not.toContain("Earlier. Background only");
});

it("brings what his last week showed, in every request about his days", () => {
  for (const ask of [ASKS.evening, ASKS.tough, ASKS.good, ASKS.week]) expect(inputFor(ask)).toContain(ASKS.evening.known.noticed);
  expect(inputFor({ ...ASKS.evening, known: { ...ASKS.evening.known, noticed: null } })).not.toContain("last week");
});

it("sees what he feared next to how it went", () => {
  const input = evening({ ...line("today, night", "One"), feared: "He'll laugh", went: "He nodded" });
  expect(input).toMatch(/They feared: <<<\nHe'll laugh\n>>>\nHow it went: <<<\nHe nodded\n>>>/);
  expect(evening(line("today, night", "One"))).not.toContain("feared");
});

it("is told not to bring back an old problem", () => {
  expect(instructionsFor("evening")).toMatch(/not come up in the last seven days/);
});

it("knows the activities, where one is asked for, and what helped", () => {
  for (const kind of ["tough", "evening", "plan"] as const) {
    const told = instructionsFor(kind);
    for (const key of ACTIVITY_KEYS) expect(told, `${kind} ${key}`).toContain(`${key}: ${ACTIVITIES[key].name}`);
    expect(told).toMatch(/After anger, a calm one/);
  }
  for (const kind of ["good", "question", "week"] as const) expect(instructionsFor(kind)).not.toContain(ACTIVITIES.walk.name);
  expect(inputFor(ASKS.tough)).toContain("walk 3 of 4");
  expect(inputFor({ ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [] } })).not.toContain("lighter afterwards");
});
