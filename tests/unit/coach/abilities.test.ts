import { describe, expect, it } from "vitest";
import { ABILITIES, ABILITY_KEYS, abilityFor, focusOf, levelsNow, PATTERN_ABILITY, standing } from "@/lib/coach/abilities";
import { PATTERN_KEYS } from "@/lib/coach/playbook";
import { addDays } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { check } from "./make";

const START = "2026-12-01";
type Proof = RecordOf<"proofs">;
let n = 0;
/** An entry on a day, and the level it shows. */
const moment = (date: string, level: number, more: Partial<RecordOf<"mood_checks">> = {}, mine: boolean | null = null, about = {}) => {
  const id = `e${n++}`;
  return {
    entry: check({ id, local_date: date, created_at: `${date}T06:00:00Z`, note: "Something happened.", side: "tough", ...more }, about),
    proof: { id: `p${id}`, ability: "calm", level, mood_check_id: id, mine, local_date: date } as Proof,
  };
};
type Moment = ReturnType<typeof moment>;
const at = (moments: Moment[], { level = 2, today = "2026-12-28", ability = "calm" as const, since = START } = {}) =>
  standing(ability, { level: level as 1 | 2 | 3 | 4 | 5, since }, { proofs: moments.map((m) => m.proof), checks: moments.map((m) => m.entry), today });

describe("the table", () => {
  it("has eight abilities with five levels, a line for the plan, and three tasks with a smaller one each", () => {
    expect(ABILITY_KEYS).toHaveLength(8);
    for (const key of ABILITY_KEYS) {
      const { levels, how, tasks, belief } = ABILITIES[key];
      expect(new Set(levels).size).toBe(5);
      expect(how).toMatch(/^If .+, I .+\.$/);
      expect(tasks).toHaveLength(3);
      for (const line of [...levels, how, belief.from, belief.to, ...tasks.flat()]) expect([...line].length).toBeLessThanOrEqual(120);
    }
  });
  it("knows for each pattern which ability it asks for", () => {
    for (const p of PATTERN_KEYS) expect(ABILITY_KEYS).toContain(PATTERN_ABILITY[p]);
  });
});

describe("up by proof only", () => {
  it("three moments on three days that show the next level", () => {
    const two = [moment("2026-12-20", 3), moment("2026-12-21", 3)];
    expect(at(two)).toMatchObject({ level: 2, steps: 2 });
    // A second one on the same day is no third day.
    expect(at([...two, moment("2026-12-21", 3)])).toMatchObject({ level: 2, steps: 2 });
    expect(at([...two, moment("2026-12-22", 3)])).toMatchObject({ level: 3, steps: 0 });
  });
  it("a moment that shows a higher level also shows the ones below", () => {
    const days = ["2026-12-07", "2026-12-15", "2026-12-22"];
    expect(at(days.map((d) => moment(d, 4)))).toMatchObject({ level: 4 });
  });
  it("a level that speaks of weeks needs three weeks", () => {
    // Level 4 of Staying calm: "on most hard days".
    const oneWeek = ["2026-12-21", "2026-12-22", "2026-12-23"].map((d) => moment(d, 4));
    expect(at(oneWeek, { level: 3 })).toMatchObject({ level: 3, steps: 1 });
    expect(at(["2026-12-06", "2026-12-07", "2026-12-14"].map((d) => moment(d, 4)), { level: 3 })).toMatchObject({ level: 4 });
  });
  it("stops at five", () => {
    expect(at(["2026-12-20", "2026-12-21", "2026-12-22"].map((d) => moment(d, 5)), { level: 5 })).toMatchObject({ level: 5, steps: 0 });
  });
  it("what does not count: his no, a private one, one he keeps here, a deleted one, one from before", () => {
    const good = [moment("2026-12-20", 3), moment("2026-12-21", 3)];
    for (const bad of [
      moment("2026-12-22", 3, {}, false),
      moment("2026-12-22", 3, { is_private: true }),
      moment("2026-12-22", 3, {}, null, { kept: true }),
      { ...moment("2026-12-22", 3), entry: moment("2026-12-22", 3).entry },
      moment("2026-11-30", 3),
      moment("2026-12-29", 3),
    ])
      expect(at([...good, bad])).toMatchObject({ level: 2, steps: 2 });
  });
  it("goes by the day the entry stands on now, not by the day it had", () => {
    const moved = moment("2026-12-21", 3);
    moved.entry.local_date = "2026-12-20";
    expect(at([moment("2026-12-20", 3), moved])).toMatchObject({ steps: 1 });
  });
});

describe("needs care", () => {
  const old = ["2026-12-20", "2026-12-22", "2026-12-24"].map((d) => moment(d, 1));
  it("three times the old way in two weeks, and never the new", () => {
    expect(at(old)).toMatchObject({ level: 2, needsCare: true });
    expect(at(old.slice(1))).toMatchObject({ needsCare: false });
    expect(at([...old, moment("2026-12-25", 2)])).toMatchObject({ needsCare: false });
    expect(at(old, { today: "2027-01-10" })).toMatchObject({ level: 2, needsCare: false });
  });
});

describe("his abilities", () => {
  const settings = { abilities: { body: { level: 1, since: START }, speak_up: { level: 3, since: START }, calm: { level: 2, since: START } } };
  const sprint = { feeling_shifts: [{ from: "speak_up", to: "", how: "" }, { from: "calm", to: "", how: "" }] };
  it("the two in focus come first, in the order of the plan", () => {
    const all = levelsNow({ settings: settings as never, sprint, proofs: [], checks: [], today: START });
    expect(all.map((a) => [a.ability, a.level, a.focus])).toEqual([["speak_up", 3, true], ["calm", 2, true], ["body", 1, false]]);
    expect(levelsNow({ settings: undefined, sprint: null, proofs: [], checks: [], today: START })).toEqual([]);
  });
  it("a plan from before names patterns, and each asks for an ability", () => {
    expect(focusOf({ feeling_shifts: [{ from: "replaying", to: "", how: "" }] })).toEqual(["let_go"]);
    expect(focusOf({ feeling_shifts: [{ from: "nonsense", to: "", how: "" }] })).toEqual([]);
    expect(abilityFor("held_back")).toBe("speak_up");
  });
  it("shows the moments, the newest first", () => {
    const moments = [moment("2026-12-20", 3), moment(addDays("2026-12-20", 2), 1)];
    expect(at(moments).moments.map((m) => m.entry.local_date)).toEqual(["2026-12-22", "2026-12-20"]);
  });
});
