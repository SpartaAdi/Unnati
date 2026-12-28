import { describe, expect, it } from "vitest";
import type { AbilityNow } from "@/lib/coach/abilities";
import { areaOf, CHANGE, hasBegun, isMonthly, levelsUp, OPEN, ownQuestions, reviewOn, SOMEONE, sundayNow } from "@/lib/coach/sunday";
import type { RecordOf } from "@/lib/records";
import { check } from "./make";

const ZONE = "Asia/Kolkata";
const SUNDAY = "2027-01-03";
const at = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`);
const row = (n: number, more: Partial<RecordOf<"talk">> = {}) =>
  ({ id: `t${n}`, kind: "sunday", n, local_date: SUNDAY, created_at: `2027-01-03T06:00:0${n}Z`, question: `Q${n}`, answer: null, skipped: null, ...more }) as RecordOf<"talk">;

describe("when", () => {
  it.each([
    ["2027-01-03", "09:59", null],
    ["2027-01-03", "10:00", SUNDAY],
    ["2027-01-04", "02:00", SUNDAY],
    ["2027-01-04", "09:00", SUNDAY],
    ["2027-01-05", "23:50", SUNDAY],
    ["2027-01-06", "03:50", SUNDAY],
    ["2027-01-06", "04:10", null],
    ["2027-01-03", "00:30", null],
  ])("%s at %s", (day, time, expected) => expect(reviewOn(at(day, time), ZONE)).toBe(expected));
  it("not in the first days", () => {
    expect(hasBegun(["2027-01-01"], SUNDAY)).toBe(false);
    expect(hasBegun(["2026-12-31", "2027-01-03"], SUNDAY)).toBe(true);
    expect(hasBegun([], SUNDAY)).toBe(false);
  });
});

describe("where he is in it", () => {
  it("four pages, then the end", () => {
    expect(sundayNow([], SUNDAY)).toMatchObject({ page: 1, open: [], begun: false });
    expect(sundayNow([row(1)], SUNDAY)).toMatchObject({ page: 1, begun: true, open: [{ n: 1 }] });
    expect(sundayNow([row(1, { answer: "Fine" })], SUNDAY)).toMatchObject({ page: 2, open: [] });
    expect(sundayNow([row(1, { answer: "Fine" }), row(3, { skipped: true }), row(4)], SUNDAY)).toMatchObject({ page: 2, open: [{ n: 4 }] });
    expect(sundayNow([row(1, { answer: "Fine" }), row(3, { skipped: true })], SUNDAY)).toMatchObject({ page: 3 });
    expect(sundayNow([row(1, { answer: "a" }), row(6, { answer: "b" })], SUNDAY)).toMatchObject({ page: 4 });
    expect(sundayNow([row(8, { answer: "b" })], SUNDAY)).toMatchObject({ page: 5 });
  });
  it("two devices that made the same page apart show one question for each number", () => {
    const rows = [row(1, { answer: "a" }), row(3, { id: "x" }), row(3, { id: "y", created_at: "2027-01-03T07:00:00Z" })];
    expect(sundayNow(rows, SUNDAY).open.map((r) => r.id)).toEqual(["x"]);
  });
  it("another Sunday and the first talk are not part of it", () => {
    expect(sundayNow([row(1, { local_date: "2026-12-27" }), row(1, { kind: "first" })], SUNDAY)).toMatchObject({ page: 1, begun: false });
  });
});

describe("once a month", () => {
  const talk = [row(1, { local_date: "2026-12-06", kind: "first" })];
  it("from the fourth week on, and not again before four weeks are over", () => {
    expect(isMonthly(talk, ["2026-12-06"], SUNDAY)).toBe(true);
    expect(isMonthly([], ["2026-12-07"], SUNDAY)).toBe(false);
    expect(isMonthly([row(2, { question: SOMEONE, local_date: "2026-12-13" })], ["2026-11-01"], SUNDAY)).toBe(false);
    expect(isMonthly([row(2, { question: SOMEONE, local_date: "2026-12-06" })], ["2026-11-01"], SUNDAY)).toBe(true);
    // The question of this very Sunday changes nothing.
    expect(isMonthly([...talk, row(2, { question: SOMEONE })], ["2026-12-06"], SUNDAY)).toBe(true);
  });
  it("a different area each week", () => {
    const weeks = ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"].map(areaOf);
    expect(new Set(weeks).size).toBe(4);
    expect(areaOf("2027-01-31")).toBe(weeks[0]);
  });
});

it("names the levels that went up this week, and only those", () => {
  const now = (ability: string, level: number) => ({ ability, level }) as AbilityNow;
  const before = [now("calm", 2), now("close", 3)];
  expect(levelsUp([now("calm", 3), now("close", 3), now("body", 4)], before)).toEqual([now("calm", 3)]);
  expect(levelsUp([now("calm", 1)], before)).toEqual([]);
});

describe("without an AI", () => {
  const week = [
    check({ id: "a", side: "tough", note: "Ravi spoke over me. I said nothing.", local_date: "2026-12-30" }, { pattern: "unheard", strength: 3 }),
    check({ id: "b", side: "tough", note: "Late train.", local_date: "2027-01-02" }),
    check({ id: "c", side: "good", note: "Cooked with my sister! It was easy.", local_date: "2027-01-01" }),
  ];
  const input = { week, focus: ["calm" as const], sunday: SUNDAY, monthly: false };
  it("page 1 is open, and once a month there is a second question", () => {
    expect(ownQuestions(1, input)).toEqual([{ question: OPEN, about: null }]);
    expect(ownQuestions(1, { ...input, monthly: true }).map((q) => q.question)).toEqual([OPEN, SOMEONE]);
  });
  it("page 2 is about the hardest moment and a good one, each by its first sentence", () => {
    const [hard, good] = ownQuestions(2, input);
    expect(hard.about).toMatchObject({ table: "mood_checks", id: "a", from: 0, to: 19 });
    expect(good.about).toMatchObject({ id: "c", from: 0, to: 22 });
  });
  it("after a week without a word it asks all the same, and nothing about what is missing", () => {
    const [only, ...none] = ownQuestions(2, { ...input, week: [] });
    expect(none).toEqual([]);
    expect(only.about).toBeNull();
    expect(only.question).not.toMatch(/miss|didn't|nothing/i);
  });
  it("never asks about what is private, kept here or unsafe", () => {
    const secret = [{ ...week[0], is_private: true }, { ...week[1], note: "I want to end my life" }];
    expect(ownQuestions(2, { ...input, week: secret })[0].about).toBeNull();
  });
  it("page 3 takes an ability in focus and the area of the week, page 4 the one change", () => {
    const questions = ownQuestions(3, input).map((q) => q.question);
    expect(questions).toHaveLength(2);
    expect(questions[0]).toContain("Staying calm");
    expect(ownQuestions(3, { ...input, focus: [] })).toHaveLength(1);
    expect(ownQuestions(4, input)).toEqual([{ question: CHANGE, about: null }]);
  });
  it("is never more than eight", () => {
    const all = ([1, 2, 3, 4] as const).flatMap((p) => ownQuestions(p, { ...input, monthly: true }));
    expect(all.length).toBeLessThanOrEqual(8);
    for (const { question } of all) expect(question.length).toBeLessThanOrEqual(300);
  });
});
