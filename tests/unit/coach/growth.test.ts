import { expect, it } from "vitest";
import { carried, daySummary } from "@/lib/coach/tally";
import { bandLine, firstPillar, startSprint } from "@/lib/coach/sprint";
import { check, situation } from "./make";

const TODAY = "2026-12-21";
const closed = (day: string, hours: number) =>
  situation({
    local_date: day,
    created_at: `${day}T06:00:00Z`,
    status: "closed",
    choice: "say",
    closed_at: new Date(Date.parse(`${day}T06:00:00Z`) + hours * 3_600_000).toISOString(),
  });

it("measures how long things stay with him, against the two weeks before", () => {
  const now = [closed("2026-12-20", 2), closed("2026-12-19", 30), closed("2026-12-15", 4)];
  const before = [closed("2026-12-02", 20), closed("2026-12-03", 26), closed("2026-12-01", 50)];
  expect(carried([...now, ...before], TODAY)).toEqual({ hours: 4, before: 26 });
  expect(carried(now, TODAY)).toEqual({ hours: 4, before: null });
  expect(carried(now.slice(1), TODAY)).toBeNull(); // two are too few to say anything
  // Private ones, and ones marked "nothing to do", do not count.
  expect(carried([...now.slice(1), { ...now[0], choice: null }], TODAY)).toBeNull();
  expect(carried([...now.slice(1), { ...now[0], is_private: true }], TODAY)).toBeNull();
});

it("sums up a day in one line", () => {
  expect(daySummary([])).toBe("Nothing written today, and that's fine.");
  expect(daySummary([check({ side: "good" })])).toBe("1 good.");
  expect(daySummary([check({ side: "good" }), check({}, { pattern: "unheard" }), check({}, { pattern: "unheard" })])).toBe(
    "1 good, 2 tough. Not heard came up twice.",
  );
  // What is private counts nowhere, and after it nothing says "that's fine".
  expect(daySummary([check({}, { pattern: "unfair" }), check({ is_private: true })])).toBe("1 tough.");
  expect(daySummary([check({ is_private: true })])).toBe("");
});

it("starts with health, unless health is steady", () => {
  expect(firstPillar({ health: 5, relationships: 2, career: 8, money: 9 })).toBe("health");
  expect(firstPillar({ health: 8, relationships: 6, career: 4, money: 9 })).toBe("career");
});

it("has a line for every point on every slider", () => {
  for (const pillar of ["health", "relationships", "career", "money"] as const) {
    const lines = Array.from({ length: 11 }, (_, n) => bandLine(pillar, n));
    expect(new Set(lines).size).toBe(4);
    expect(lines[3]).toBe(lines[0]);
    expect(lines[4]).not.toBe(lines[3]);
    expect(lines[7]).not.toBe(lines[6]);
    expect(lines[9]).toBe(lines[10]);
  }
});

it("starts 30 days from a plan, with the belief under each pattern and a truer one", () => {
  const first = { pattern: "unheard", how: "If I'm cut off, I finish.", belief: "I don't count.", instead: "My view helps.", activity: "prepare", todo: "Write your point in one line." } as const;
  const plan = startSprint({
    plan: { pillar: "career", result: "Calm in every review", plans: [first, { ...first, pattern: "replaying", belief: "", instead: "" }], practice: "breaths", focus: "I finish." },
    today: TODAY,
    number: 2,
  });
  expect(plan).toMatchObject({ number: 2, pillar: "career", starts_on: TODAY, ends_on: "2027-01-19", status: "active" });
  expect(plan.feeling_shifts).toEqual([
    { from: "unheard", to: "Grounded", how: "If I'm cut off, I finish.", activity: "prepare", todo: "Write your point in one line." },
    expect.objectContaining({ from: "replaying" }),
  ]);
  // A setup that began before there were activities has none.
  const { activity: _, todo: __, ...old } = first;
  const before = startSprint({ plan: { pillar: "career", result: "x", plans: [old], practice: "breaths", focus: "y" }, today: TODAY, number: 1 });
  expect(before.feeling_shifts).toEqual([{ from: "unheard", to: "Grounded", how: "If I'm cut off, I finish." }]);
  // In the same order, so a belief he took out leaves an empty place.
  expect(plan.belief_shifts).toEqual([{ from: "I don't count.", to: "My view helps." }, { from: "", to: "" }]);
});
