import { describe, expect, it } from "vitest";
import { type Ability, ABILITIES, PATTERN_ABILITY } from "@/lib/coach/abilities";
import type { MonthAnswer } from "@/lib/coach/asks";
import { carried, daySummary } from "@/lib/coach/tally";
import { bandLine, firstPillar, ownPlan, startSprint, withChange, withHis, withLevels } from "@/lib/coach/sprint";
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

describe("a plan for 30 days", () => {
  const line = { level: 2, why: null, belief: "I don't count.", instead: "My view helps.", activity: "prepare", todo: "Write your point in one line." } as const;
  const plan: MonthAnswer = {
    pillar: "career",
    result: "Calm in every review",
    abilities: [
      { ...line, ability: "speak_up", how: "If I'm cut off, I finish.", pattern: "unheard" },
      { ...line, ability: "calm", how: "If it gets loud, I breathe out.", pattern: null, belief: "", instead: "" },
      { ...line, ability: "body", how: "If it is late, I still walk.", pattern: null },
    ],
    goals: [],
    focus: "Call Rahul.",
    small: null,
  };
  it("has a line for each ability in focus, in his order, with the belief at the same place", () => {
    const made = startSprint({ plan, focus: ["calm", "speak_up"], goals: ["calm"], today: TODAY, number: 2 });
    expect(made).toMatchObject({ number: 2, pillar: "career", starts_on: TODAY, ends_on: "2027-01-19", status: "active", goals: ["calm"] });
    expect(made.feeling_shifts).toEqual([
      { from: "calm", to: ABILITIES.calm.levels[4], how: "If it gets loud, I breathe out.", pattern: null, activity: "prepare", todo: "Write your point in one line." },
      { from: "speak_up", to: ABILITIES.speak_up.levels[4], how: "If I'm cut off, I finish.", pattern: "unheard", activity: "prepare", todo: "Write your point in one line." },
    ]);
    expect(made.belief_shifts).toEqual([{ from: "", to: "" }, { from: "I don't count.", to: "My view helps." }]);
  });
  it("remembers the first task with its small version", () => {
    const start = (fields: Partial<MonthAnswer>) => startSprint({ plan: { ...plan, ...fields }, focus: ["calm"], goals: [], today: TODAY, number: 1 });
    expect(start({ focus: "Call them", small: "Find the number" }).daily_actions).toEqual(["Call them", "Find the number"]);
    expect(start({ focus: "Call them", small: null }).daily_actions).toBeNull();
  });
  it("never drops an ability he has, and holds six at most", () => {
    const names = (his: Ability[], abilities = plan.abilities) => withHis({ ...plan, abilities }, his).abilities.map((a) => a.ability);
    expect(names([])).toEqual(plan.abilities.map((a) => a.ability));
    expect(names(["body"]).at(-1)).toBe("body");
    const six = (["calm", "let_go", "keep_going", "both_sides", "speak_up", "share"] as const).map((ability) => ({ ...plan.abilities[0], ability }));
    expect(names(["body", "share"], six)).toEqual(["calm", "let_go", "keep_going", "both_sides", "share", "body"]);
  });
  it("takes the app's own words for one that is not in the plan", () => {
    const made = startSprint({ plan, focus: ["close"], goals: [], today: TODAY, number: 1 });
    expect(made.feeling_shifts).toMatchObject([{ from: "close", how: ABILITIES.close.how }]);
    expect(made.belief_shifts).toEqual([ABILITIES.close.belief]);
  });
  it("comes from his patterns without an AI, and leaves the levels to him", () => {
    const scores = { health: 3, relationships: 6, career: 5, money: 6 };
    const own = ownPlan({ scores, patterns: ["held_back", "unheard", "replaying"], today: TODAY });
    expect(own.pillar).toBe("health");
    expect(own.abilities[0]).toMatchObject({ ability: PATTERN_ABILITY.held_back, level: null, pattern: "held_back" });
    expect(new Set(own.abilities.map((a) => a.ability)).size).toBe(own.abilities.length);
    expect(own.abilities.length).toBeGreaterThanOrEqual(2);
    expect(own.focus.length).toBeGreaterThan(0);
    // With nothing to go by there are two all the same, and what he has already stays.
    expect(ownPlan({ scores, patterns: [], today: TODAY }).abilities).toHaveLength(2);
    expect(ownPlan({ scores, patterns: [], his: ["body", "close"], today: TODAY }).abilities.map((a) => a.ability)).toEqual(["body", "close"]);
  });
  it("holds six at most without an AI too, and what he has already goes first", () => {
    const scores = { health: 3, relationships: 6, career: 5, money: 6 };
    const names = (his: Ability[]) => ownPlan({ scores, patterns: ["unfair", "too_much", "held_back"], his, today: TODAY }).abilities.map((a) => a.ability);
    expect(names([])).toEqual(["both_sides", "body", "speak_up"]);
    const five: Ability[] = ["calm", "let_go", "keep_going", "close", "share"];
    expect(names(five)).toEqual(["both_sides", ...five]);
    const six: Ability[] = [...five, "body"];
    expect(names(six).toSorted()).toEqual(six.toSorted());
    // The one that a pattern asks for stands first, so it is the first to work on.
    expect(names(six)[0]).toBe("body");
  });
  it("puts one new line of a Sunday into the plan, next to its belief", () => {
    const running = startSprint({ plan, focus: ["calm", "speak_up"], goals: [], today: TODAY, number: 1 });
    const changed = withChange(running, { ability: "speak_up", how: "If I'm cut off, I raise a hand." });
    expect(changed!.feeling_shifts!.map((s) => s.how)).toEqual(["If it gets loud, I breathe out.", "If I'm cut off, I raise a hand."]);
    expect(changed!.belief_shifts).toEqual(running.belief_shifts);
    // A plan from before the levels has a pattern there.
    const old = { feeling_shifts: [{ from: "held_back", to: "", how: "Old" }], belief_shifts: null };
    expect(withChange(old, { ability: PATTERN_ABILITY.held_back, how: "New" })!.feeling_shifts).toEqual([{ from: "held_back", to: "", how: "New" }]);
  });
  it("offers no line for an ability he doesn't work on while both places are taken", () => {
    const running = startSprint({ plan, focus: ["calm", "speak_up"], goals: [], today: TODAY, number: 1 });
    expect(withChange(running, { ability: "close", how: "I call one friend." })).toBeNull();
    const one = withChange(startSprint({ plan, focus: ["calm"], goals: [], today: TODAY, number: 1 }), { ability: "close", how: "I call one friend." });
    expect(one!.feeling_shifts!.map((s) => s.from)).toEqual(["calm", "close"]);
    expect(one!.belief_shifts).toHaveLength(2);
    expect(one!.belief_shifts![1]).toEqual(ABILITIES.close.belief);
  });
  it("keeps the days of a level that he leaves as it is", () => {
    const had = { calm: { level: 2, since: "2026-11-01" }, close: { level: 1, since: "2026-11-01" } } as const;
    expect(withLevels(had, { calm: 3, close: 2, body: 1 }, { calm: 3, close: 1 }, TODAY)).toEqual({
      calm: { level: 2, since: "2026-11-01" }, // 3 is what he has proved since
      close: { level: 2, since: TODAY },
      body: { level: 1, since: TODAY },
    });
  });
});
