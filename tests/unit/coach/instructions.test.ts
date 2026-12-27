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

it("knows a page from his journal, and keeps an old one out of tomorrow", () => {
  const input = evening(
    line("yesterday, journal", "One"),
    line("3 days ago, night", "Two"),
    { ...line("40 days ago, journal", "Three"), fresh: true },
    line("41 days ago, journal", "Four"),
  );
  expect(input).toContain("Entry 1. yesterday, a page from their journal about the whole day. tough");
  const at = ["These decide", "One", "New pages from their journal", "Entry 3. 40 days ago, a page from", "Three", "Earlier. Background only", "Two", "Four"].map((t) => input.indexOf(t));
  expect(at).toEqual(at.toSorted((a, b) => a - b));
  expect(Math.min(...at)).toBeGreaterThanOrEqual(0);
  expect(evening(line("today, night", "One"))).not.toContain("journal");
  expect(instructionsFor(ASKS.evening)).toMatch(/an entry from today or a new page from their journal/);
  // Nothing from the last two days: the newest entries decide, and still not a page of last month.
  const page = { ...line("40 days ago, journal", "Three"), fresh: true as const };
  const quiet = evening(line("3 days ago, night", "Two"), page);
  const order = ["Nothing from today and yesterday. Go by the newest of these", "Two", "New pages from their journal", "Entry 2. 40 days ago", "Three"].map((t) => quiet.indexOf(t));
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(order[0]).toBeGreaterThanOrEqual(0);
  expect(quiet).not.toContain("Background only");
  // Only pages: then there has to be something else to go by.
  const alone = evening(page);
  expect(alone).toContain("Nothing from the last two weeks but new pages from their journal, about earlier days. Go by their plan and their profile, and by what still holds in these pages");
  expect(alone).toContain("Entry 1. 40 days ago");
  expect(alone).not.toMatch(/Go by the newest of these|don't decide/);
});

it("answers a page for the whole day, not its first line", () => {
  expect(inputFor({ ...ASKS.tough, when: "yesterday, journal" })).toContain("It is a page from their journal about the whole of yesterday. Answer what weighs most in it.");
  expect(inputFor({ ...ASKS.good, when: "today, journal" })).toContain("about the whole of today");
  expect(inputFor(ASKS.tough)).not.toContain("journal");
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
  const [alone] = evening(line("today, night", "One")).split("What the app knows");
  expect(alone).not.toContain("feared");
});

it("is told not to bring back an old problem", () => {
  expect(instructionsFor(ASKS.evening)).toMatch(/not come up in the last seven days/);
});

it("knows the activities, where one is asked for, and what helped", () => {
  for (const kind of ["tough", "evening", "plan"] as const) {
    const told = instructionsFor(ASKS[kind]);
    for (const key of ACTIVITY_KEYS) expect(told, `${kind} ${key}`).toContain(`${key}: ${ACTIVITIES[key].name}`);
    expect(told).toMatch(/After anger, a calm one/);
  }
  // He gave a long answer about his whole life once, and got a question about one half-sentence of it.
  expect(instructionsFor(ASKS.question)).toMatch(/everything they told you/);
  expect(instructionsFor(ASKS.question)).not.toMatch(/one detail from the last answer/);
  for (const kind of ["good", "question", "week"] as const) expect(instructionsFor(ASKS[kind])).not.toContain(ACTIVITIES.walk.name);
  expect(inputFor(ASKS.tough)).toContain("walk 3 of 4");
  expect(inputFor({ ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [] } })).not.toContain("lighter afterwards");
});

it("reads what he told about himself, his scores and his fears before a meeting, wherever it knows him", () => {
  for (const kind of ["tough", "good", "evening", "week", "speed"] as const) {
    const input = inputFor(ASKS[kind]);
    expect(input).toMatch(/What they told about themselves:\n<<<\nI say yes too fast/);
    expect(input).toContain("How they scored their life, 0 to 10: Health 3 (was 4), Relationships 6, Career 5, Money 6. Days I exercised: 2 of 7.");
    expect(input).toMatch(/Before a meeting, 2 days ago, morning, they feared: <<<\nThey will say no to the price\.\n>>>\nIt did not come true\.\nHow it went: <<<\nThey asked for a second call\.\n>>>/);
  }
});

it("speaks of placeholders only to an older copy of the app, which still hides names", () => {
  expect(instructionsFor(ASKS.tough)).not.toContain("[Person 1]");
  expect(instructionsFor({ ...ASKS.tough, text: "[Person 1] left" })).toContain("[Person 1]");
});

it("is told to be honest, and what it may say about health", () => {
  for (const ask of Object.values(ASKS)) {
    expect(instructionsFor(ask)).toMatch(/Don't just agree/);
    expect(instructionsFor(ask)).toMatch(/what they or their doctor decided/);
  }
});
