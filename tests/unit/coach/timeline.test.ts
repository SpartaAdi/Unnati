import { describe, expect, it } from "vitest";
import { basedOn, lastDays, metCalmly, moves, noticedIn, weeks } from "@/lib/coach/timeline";
import type { RecordOf } from "@/lib/records";
import { check, situation } from "./make";

const TODAY = "2026-12-24"; // a Thursday
const hard = (local_date: string, pattern: "unheard" | "replaying" | "unfair" | null = "unheard", n = 1) =>
  Array.from({ length: n }, () => check({ local_date }, { pattern }));
const calm = (local_date: string, pattern: "unheard" | null = null) => check({ local_date, side: "good" }, { pattern });

describe("what comes up more, and what less", () => {
  it("compares the last 7 days with the 7 before", () => {
    const checks = [
      ...hard("2026-12-24", "unheard", 3), ...hard("2026-12-18", "unheard"), ...hard("2026-12-17", "unheard"), // 4 now, 1 before
      ...hard("2026-12-20", "replaying"), ...hard("2026-12-12", "replaying", 5), // 1 now, 5 before
      ...hard("2026-12-10", "unfair", 9), // too long ago for both
    ];
    expect(moves(checks, TODAY)).toEqual([
      { pattern: "replaying", now: 1, before: 5 },
      { pattern: "unheard", now: 4, before: 1 },
    ]);
  });
  it("one more or less is no change", () =>
    expect(moves([...hard("2026-12-24", "unheard", 2), ...hard("2026-12-15")], TODAY)).toEqual([]));
  it("says nothing unless he wrote in both weeks", () => {
    expect(moves(hard("2026-12-24", "unheard", 4), TODAY)).toEqual([]);
    expect(moves(hard("2026-12-15", "unheard", 4), TODAY)).toEqual([]);
    expect(moves([...hard("2026-12-24", "unheard", 4), calm("2026-12-15")], TODAY)).toEqual([{ pattern: "unheard", now: 4, before: 0 }]);
  });
  it("counts only hard moments, and never a private one", () => {
    const secret = Array.from({ length: 4 }, () => check({ local_date: TODAY, is_private: true }, { pattern: "unfair" }));
    const met = [1, 2, 3].map(() => calm(TODAY, "unheard"));
    expect(moves([...secret, ...met, calm("2026-12-15")], TODAY)).toEqual([]);
  });
});

describe("week by week", () => {
  const closed = (day: string, hours: number) =>
    situation({ local_date: day, status: "closed", choice: "say", closed_at: new Date(Date.parse(`${day}T06:00:00Z`) + hours * 3_600_000).toISOString() });

  it("goes from Monday to Sunday, the newest first, and leaves out weeks without a word", () => {
    const checks = [...hard("2026-12-21", "unheard", 2), calm("2026-12-22"), ...hard("2026-12-20", "replaying"), ...hard("2026-12-06", null)];
    expect(weeks(checks, [], TODAY)).toEqual([
      { from: "2026-12-21", to: "2026-12-24", good: 1, tough: 2, top: "unheard", hours: null },
      { from: "2026-12-14", to: "2026-12-20", good: 0, tough: 1, top: "replaying", hours: null },
      { from: "2026-11-30", to: "2026-12-06", good: 0, tough: 1, top: null, hours: null },
    ]);
  });
  it("says how long hard things stayed open, from three on", () => {
    const open = [closed("2026-12-21", 2), closed("2026-12-22", 30), closed("2026-12-22", 5)];
    expect(weeks(hard("2026-12-21"), open, TODAY)[0].hours).toBe(5);
    expect(weeks(hard("2026-12-21"), open.slice(1), TODAY)[0].hours).toBeNull();
    expect(weeks(hard("2026-12-21"), [...open.slice(1), { ...open[0], is_private: true }], TODAY)[0].hours).toBeNull();
  });
  it("goes back eight weeks, and counts nothing private", () => {
    const many = Array.from({ length: 12 }, (_, i) => new Date(Date.parse(TODAY) - i * 7 * 86_400_000).toISOString().slice(0, 10));
    expect(weeks(many.flatMap((d) => hard(d)), [], TODAY)).toHaveLength(8);
    expect(weeks([check({ local_date: TODAY, is_private: true }, { pattern: "unheard" })], [], TODAY)).toEqual([]);
  });
});

it("has every one of the last days, also the empty ones, the oldest first", () => {
  const days = lastDays([{ ...calm(TODAY), emotion: "Calm" }, ...hard("2026-12-23", null, 2).map((c) => ({ ...c, emotion: "Low" })), ...hard("2026-12-10"), ...hard("2026-12-25"), check({ local_date: TODAY, is_private: true })], TODAY);
  expect(days).toHaveLength(14);
  expect(days[0]).toEqual({ date: "2026-12-11", good: 0, tough: 0, felt: [] });
  expect(days.slice(-2)).toEqual([
    { date: "2026-12-23", good: 0, tough: 2, felt: ["Low"] },
    { date: TODAY, good: 1, tough: 0, felt: ["Calm"] },
  ]);
});

it("says which entries a morning card goes by", () => {
  const on = (days: string[]) => basedOn(days.map((d) => check({ local_date: d })), TODAY);
  expect(on(["2026-12-23", "2026-12-23", "2026-12-23", "2026-12-22", "2026-12-10"])).toBe("From 3 entries yesterday and 2 in the two weeks before. The newest count most.");
  expect(on(["2026-12-23"])).toBe("From 1 entry yesterday.");
  expect(on(["2026-12-22", "2026-12-20"])).toBe("From 2 entries in the last two weeks. The newest count most.");
  expect(on(["2026-12-20"])).toBe("From 1 entry in the last two weeks.");
  // Today's come after the card, and 14 days is where it ends.
  expect(on([TODAY, "2026-12-09"])).toBeNull();
  expect(basedOn([check({ local_date: "2026-12-23", is_private: true })], TODAY)).toBeNull();
});

it("counts what he met calmly, next to the two weeks before", () => {
  const met = [calm(TODAY, "unheard"), calm("2026-12-11", "unheard"), calm("2026-12-10", "unheard"), calm(TODAY), ...hard(TODAY)];
  expect(metCalmly(met, TODAY)).toEqual({ times: 2, before: 1 });
  // Without a word in the two weeks before there is nothing to compare with.
  expect(metCalmly([calm(TODAY, "unheard")], TODAY)).toEqual({ times: 1, before: null });
  expect(metCalmly([calm("2026-12-10", "unheard"), calm(TODAY)], TODAY)).toBeNull();
  expect(metCalmly([check({ local_date: TODAY, side: "good", is_private: true }, { pattern: "unheard" })], TODAY)).toBeNull();
});

it("finds what Gemini noticed in a week, as long as the entries behind it are there", () => {
  const entry = check({ local_date: "2026-12-16" }, { pattern: "unheard" });
  const row = (local_date: string, noticed: string | null, read = [entry.id]) =>
    ({ id: local_date, local_date, beliefs: null, week: { noticed, read } }) as unknown as RecordOf<"profiles">;
  const line = weeks([entry], [], TODAY)[0];
  expect(noticedIn(line, [row("2026-12-20", "Long meetings."), row("2026-12-13", "Older")], [entry], [])).toBe("Long meetings.");
  expect(noticedIn(line, [row("2026-12-13", "Older"), row("2026-12-21", "Newer")], [entry], [])).toBeNull();
  expect(noticedIn(line, [row("2026-12-20", "Long meetings.", [entry.id, "gone"])], [entry], [])).toBeNull();
  expect(noticedIn(line, [row("2026-12-20", null)], [entry], [])).toBeNull();
});
