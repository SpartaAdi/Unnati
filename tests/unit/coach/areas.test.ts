import { expect, it } from "vitest";
import { areas, change, FACTS, lastScores, scoringDue } from "@/lib/coach/areas";
import type { Pillar, RecordOf } from "@/lib/records";

type Profile = RecordOf<"profiles">;
/** Health changes, the others stay at 6. */
const scored = (day: string, health: number, days?: Partial<Record<Pillar, number>>, time = "05:00") =>
  ({
    id: `${day}-${time}`,
    local_date: day,
    created_at: `${day}T${time}:00Z`,
    pillar_scores: { health, relationships: 6, career: 6, money: 6, ...(days && { days }) },
  }) as Profile;
const other = (day: string) => ({ id: `week-${day}`, local_date: day, created_at: `${day}T15:00:00Z`, week: { moved: false } }) as Profile;
const row = (profiles: Profile[], pillar: Pillar) => areas(profiles)!.rows.find((r) => r.pillar === pillar)!;

it("says nothing before the first scoring", () => {
  expect(areas([])).toBeNull();
  expect(areas([other("2026-12-20")])).toBeNull();
});

it("shows one scoring without a change", () => {
  const all = areas([scored("2026-12-23", 5)])!;
  expect(all.dates).toEqual(["2026-12-23"]);
  expect(all.rows.map((r) => [r.pillar, r.scores, r.days])).toEqual([
    ["health", [5], null],
    ["relationships", [6], null],
    ["career", [6], null],
    ["money", [6], null],
  ]);
  expect(change([5])).toBeNull();
});

it("shows the latest six, the oldest first", () => {
  const days = ["2026-12-23", "2026-12-27", "2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"];
  const all = [...days.map((day, n) => scored(day, n)), other("2027-01-31")];
  expect(areas(all)!.dates).toEqual(days.slice(1));
  expect(row(all, "health").scores).toEqual([1, 2, 3, 4, 5, 6]);
});

it("counts a day once, with what he said last", () => {
  const all = [scored("2026-12-27", 4, { health: 2 }), scored("2026-12-27", 7, undefined, "16:00"), scored("2027-01-03", 8)];
  expect(row(all, "health")).toEqual({ pillar: "health", scores: [7, 8], days: null });
  expect(areas(all)!.newest.id).toBe("2027-01-03-05:00");
});

it("puts a dash where he said nothing, also after a plan for another area", () => {
  const all = [
    scored("2026-12-23", 5),
    scored("2026-12-27", 5, { health: 0 }),
    scored("2027-01-03", 6),
    scored("2027-01-24", 7, { career: 3 }),
  ];
  expect(row(all, "health").days).toEqual([null, 0, null, null]);
  expect(row(all, "career").days).toEqual([null, null, null, 3]);
  expect(row(all, "money").days).toBeNull();
});

it("compares the first and the last number there is", () => {
  expect(change([5, 5, 6, 7])).toBe("Up 2");
  expect(change([7, 9, 6])).toBe("Down 1");
  expect(change([6, 3, 6])).toBe("Same");
  expect(change([null, 0, null, 4, null])).toBe("Up 4");
  expect(change([null, 3, null])).toBeNull();
  expect(change([null])).toBeNull();
});

it("starts the sliders from the last scores, and never takes the fact along", () => {
  expect(lastScores([])).toEqual({ health: 5, relationships: 5, career: 5, money: 5 });
  expect(lastScores([scored("2026-12-27", 4, { health: 2 }), other("2026-12-27")])).toEqual({
    health: 4,
    relationships: 6,
    career: 6,
    money: 6,
  });
});

it("asks once a week", () => {
  expect(scoringDue([scored("2026-12-23", 5)], "2026-12-20")).toBe(false);
  expect(scoringDue([scored("2026-12-23", 5), other("2026-12-27")], "2026-12-27")).toBe(true);
  expect(scoringDue([scored("2026-12-28", 5)], "2026-12-27")).toBe(false);
});

it("has one fact for every area", () => {
  for (const { ask, row: label } of Object.values(FACTS)) {
    expect(ask).toMatch(/^On how many of the last 7 days did you .+\?$/);
    expect(label).toMatch(/^Days I /);
  }
});
