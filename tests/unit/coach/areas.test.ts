import { expect, it } from "vitest";
import { areas, change, endScores, FACTS, lastScores, scoringDue } from "@/lib/coach/areas";
import type { Pillar, RecordOf } from "@/lib/records";

type Profile = RecordOf<"profiles">;
/** Health changes, the others stay at 6. */
const scored = (day: string, health: number, days?: Partial<Record<Pillar, number | null>>, time = "05:00") =>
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

it("counts a day once, with what he said last about each number", () => {
  // Scored in the morning with the fact, then the next plan was made the same day.
  const day = [scored("2026-12-27", 4, { health: 2 }), scored("2026-12-27", 7, undefined, "16:00")];
  expect(row(day, "health")).toEqual({ pillar: "health", scores: [7], days: [2] });
  expect(areas(day)!.newest).toMatchObject({ id: "2026-12-27-16:00", pillar_scores: { health: 7, days: { health: 2 } } });
  expect(row([...day, scored("2026-12-27", 7, { health: 5 }, "17:00")], "health").days).toEqual([5]);
  expect(row([...day, scored("2026-12-27", 7, { health: null }, "17:00")], "health").days).toBeNull(); // taken back
  expect(row([...day, scored("2027-01-03", 8)], "health")).toEqual({ pillar: "health", scores: [7, 8], days: [2, null] });
});

it("goes by the date, also after he has flown west", () => {
  const all = [scored("2026-12-28", 4), scored("2026-12-27", 6, undefined, "05:30"), scored("2026-12-28", 8, undefined, "23:00")];
  expect(areas(all)!.dates).toEqual(["2026-12-27", "2026-12-28"]);
  expect(row(all, "health").scores).toEqual([6, 8]);
  expect(areas(all)!.newest.id).toBe("2026-12-28-23:00");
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
  const due = (all: Profile[], sunday: string) => scoringDue(all, { sunday, today: "2026-12-29", sprint: undefined });
  expect(due([scored("2026-12-23", 5)], "2026-12-20")).toBe(false);
  expect(due([scored("2026-12-23", 5), other("2026-12-27")], "2026-12-27")).toBe(true);
  expect(due([scored("2026-12-28", 5)], "2026-12-27")).toBe(false);
});

it("leaves it to the end of the plan, when that asks too", () => {
  const sprint = { starts_on: "2026-12-14", ends_on: "2027-01-12", created_at: "2026-12-14T06:00:00Z" } as RecordOf<"sprints">;
  const first = scored("2026-12-14", 5);
  const due = (all: Profile[], sunday: string, today: string) => scoringDue(all, { sunday, today, sprint });
  expect(due([first], "2027-01-10", "2027-01-12")).toBe(true); // the last day of the plan
  expect(due([first], "2027-01-10", "2027-01-13")).toBe(false); // "My 30 days" has the button now
  const last = [first, scored("2027-01-06", 6)];
  expect(endScores(sprint, last)).toMatchObject({ health: 6 });
  expect(due(last, "2027-01-10", "2027-01-13")).toBe(true); // it has its scores, so the week asks as always
  expect(endScores(sprint, [first, scored("2027-01-05", 6)])).toBeUndefined();
});

it("has one fact for every area", () => {
  for (const { ask, row: label } of Object.values(FACTS)) {
    expect(ask).toMatch(/^On how many of the last 7 days did you .+\?$/);
    expect(label).toMatch(/^Days I /);
  }
});
