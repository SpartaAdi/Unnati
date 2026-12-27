import { describe, expect, it } from "vitest";
import { activeDays, daysHere, eq, type Everything, fullWeeks, hardTimes, level, points, week } from "@/lib/progress";
import type { RecordOf } from "@/lib/records";
import { check, did, good, situation, win } from "./coach/make";

const ZONE = "Asia/Kolkata";
const at = (day: string, time = "20:00") => new Date(`${day}T${time}:00+05:30`);
const none: Everything = { mood_checks: [], situations: [], good_things: [], wins: [], evenings: [], daily_cards: [], activities: [] };
const on = (day: string, time = "12:00") => ({ local_date: day, created_at: at(day, time).toISOString() });
const evening = (day: string) => ({ id: day, ...on(day, "21:30"), is_private: false }) as RecordOf<"evenings">;
const card = (day: string, more: Partial<RecordOf<"daily_cards">>) => ({ id: day, ...on(day), ...more }) as RecordOf<"daily_cards">;
const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `2026-12-${String(from + i).padStart(2, "0")}`);

describe("points", () => {
  it("adds up what he noticed and did, good or tough alike", () => {
    expect(points(none)).toBe(0);
    expect(points({ ...none, mood_checks: [check({ side: "good" }), check()] })).toBe(20);
    expect(points({ ...none, good_things: [good()], evenings: [evening("2026-12-01")], wins: [win()] })).toBe(85);
    expect(
      points({ ...none, daily_cards: [card("2026-12-01", { done_at: "2026-12-01T02:00:00Z", practice_done: true }), card("2026-12-02", { practice_done: false })] }),
    ).toBe(30);
    expect(points({ ...none, activities: [did(), did({ lighter: false })] })).toBe(30);
  });

  it("counts something hard once he closed it with a choice, and nothing private", () => {
    const closed = { status: "closed" as const, choice: "say" as const, closed_at: "2026-12-01T10:00:00Z" };
    expect(points({ ...none, situations: [situation(closed), situation(), situation({ ...closed, closed_at: null })] })).toBe(40);
    expect(points({ ...none, mood_checks: [check({ is_private: true })], situations: [situation({ ...closed, is_private: true })] })).toBe(0);
  });

  it("makes levels, each a little longer than the last", () => {
    expect(level(0)).toEqual({ n: 1, name: "Noticing", from: 0, next: 200 });
    expect(level(199).n).toBe(1);
    expect(level(200)).toEqual({ n: 2, name: "Naming", from: 200, next: 500 });
    expect(level(900)).toMatchObject({ n: 4, name: "Choosing", next: 1400 });
    expect(level(100_000).name).toBe("Calm");
  });
});

describe("the days he showed up", () => {
  it("counts each day once, whatever he did, but not a private entry", () => {
    expect(
      activeDays({
        ...none,
        mood_checks: [check(on("2026-12-02")), check(on("2026-12-02")), check({ ...on("2026-12-05"), is_private: true })],
        good_things: [good(on("2026-12-01"))],
        evenings: [evening("2026-12-03")],
      }),
    ).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });

  it("shows this week from Monday to Sunday", () => {
    // 2026-12-21 is a Monday.
    expect(week(["2026-12-20", "2026-12-21", "2026-12-23"], "2026-12-23")).toEqual([true, false, true, false, false, false, false]);
    expect(week(["2026-12-21"], "2026-12-27")).toEqual([true, false, false, false, false, false, false]);
  });

  it("calls a week full from five days on, and never takes one back", () => {
    expect(fullWeeks(days(14, 17))).toBe(0);
    expect(fullWeeks(days(14, 18))).toBe(1);
    expect(fullWeeks([...days(7, 11), ...days(16, 20)])).toBe(2);
    expect(fullWeeks(days(17, 22))).toBe(0); // six days, but four in one week and two in the next
  });
});

it("a day with only an activity is a day he showed up", () => {
  expect(activeDays({ ...none, activities: [did(on("2026-12-03"))] })).toEqual(["2026-12-03"]);
});

it("knows on which days he was here, also when a page is from long ago", () => {
  const page = check({ ...on("2026-12-05"), local_date: "2025-03-04", source: "journal" });
  const all = { ...none, mood_checks: [check(on("2026-12-02")), page], good_things: [good(on("2026-12-03"))] };
  expect(daysHere(all, ZONE)).toEqual(["2026-12-02", "2026-12-03", "2026-12-05"]);
  expect(activeDays(all)).toEqual(["2025-03-04", "2026-12-02", "2026-12-03"]);
});

describe("EQ score", () => {
  const four = (day: string) => ["10:00", "14:00", "18:00", "21:00"].map((time) => check({ ...on(day, time), side: "good" }));

  it("waits for five days", () => {
    expect(eq(none, ZONE, at("2026-12-05"))).toBeNull();
    expect(eq({ ...none, mood_checks: days(1, 4).flatMap(four) }, ZONE, at("2026-12-04"))).toBeNull();
    expect(eq({ ...none, mood_checks: days(1, 5).flatMap(four) }, ZONE, at("2026-12-05"))).toEqual({
      score: 100,
      parts: { awareness: 25, recovery: null, expression: null, reframing: null },
    });
  });

  it("counts check-ins against the days since he began, and 70% is enough", () => {
    const one = days(1, 10).map((day) => check({ ...on(day), side: "good" }));
    // 10 of 40 is 25%, and 25 of 70 is 36%.
    expect(eq({ ...none, mood_checks: one }, ZONE, at("2026-12-10"))?.parts.awareness).toBe(9);
    // More than four on one day never stand in for another day.
    const heap = [...one, ...Array.from({ length: 20 }, () => check({ ...on("2026-12-10"), side: "good" as const }))];
    expect(eq({ ...none, mood_checks: heap }, ZONE, at("2026-12-10"))?.parts.awareness).toBe(12);
  });

  const base = { ...none, mood_checks: days(1, 5).flatMap(four) };
  const hard = (hours: number | null, more: Partial<RecordOf<"situations">> = {}) =>
    situation({
      ...on("2026-12-03", "10:00"),
      choice: "let_go",
      status: hours === null ? "open" : "closed",
      closed_at: hours === null ? null : new Date(at("2026-12-03", "10:00").getTime() + hours * 3_600_000).toISOString(),
      ...more,
    });

  it.each([
    [[4], 25],
    [[5], 18],
    [[1, 30, 100], 10],
    [[60], 4],
    [[null], 4], // still open, for more than two days
  ])("scores recovery after %j hours with %i", (hours, score) => {
    const situations = (hours as (number | null)[]).map((h) => hard(h));
    expect(eq({ ...base, situations }, ZONE, at("2026-12-05"))?.parts.recovery).toBe(score);
  });

  it("leaves out what he put aside himself, and what is private", () => {
    const situations = [hard(1, { closed_at: null, choice: null }), hard(1, { is_private: true })];
    expect(eq({ ...base, situations }, ZONE, at("2026-12-05"))?.parts.recovery).toBeNull();
    // Before a meeting: a fear, but nothing hard that he carries.
    const meeting = hard(null, { mood_check_id: null, feared: "I'll freeze", choice: null });
    expect(eq({ ...base, situations: [meeting] }, ZONE, at("2026-12-05"))?.parts).toEqual(eq(base, ZONE, at("2026-12-05"))?.parts);
  });

  it("scores what he meant to say and did, but not what he chose only today", () => {
    const say = (hours: number | null, day = "2026-12-03") => hard(hours, { choice: "say", ...on(day, "10:00") });
    const of = (situations: RecordOf<"situations">[]) => eq({ ...base, situations }, ZONE, at("2026-12-05"))?.parts.expression;
    expect(of([say(3), say(null)])).toBe(13);
    expect(of([say(3), say(null, "2026-12-05")])).toBe(25);
    expect(of([say(null, "2026-12-05")])).toBeNull();
  });

  it("begins with the first day he wrote here, not with the day of an old page", () => {
    const page = (day: string, pasted: string) => check({ ...on(pasted), local_date: day, side: "good", source: "journal" });
    const all = (...pages: ReturnType<typeof page>[]) => ({ ...base, mood_checks: [...base.mood_checks, ...pages] });
    const score = (all: Everything) => eq(all, ZONE, at("2026-12-05"))?.parts.awareness;
    expect(score(all(page("2025-03-04", "2026-12-05"), page("2026-11-28", "2026-12-05")))).toBe(25);
    // Nor do pages about the days before it make the score rise, to fall again later.
    const few = days(5, 10).map((d) => check(on(d)));
    const before = days(1, 4).map((d) => page(d, "2026-12-10"));
    const later = (checks: ReturnType<typeof page>[]) => eq({ ...none, mood_checks: checks }, ZONE, at("2026-12-10"))?.parts.awareness;
    expect(later([...few, ...before])).toBe(later(few));
    // Five pages in one evening are not five days with the app.
    expect(score({ ...none, mood_checks: days(1, 5).map((d) => page(d, "2026-12-05")) })).toBeUndefined();
    // Whoever writes only his journal gets there too.
    expect(score({ ...none, mood_checks: days(1, 5).map((d) => page(d, d)) })).toBe(9);
  });

  it("scores wins, four for the full part, and scales what is there to 100", () => {
    const wins = [win(on("2026-12-02")), win(on("2026-12-03"))];
    expect(eq({ ...base, wins }, ZONE, at("2026-12-05"))).toEqual({
      score: 75,
      parts: { awareness: 25, recovery: null, expression: null, reframing: 13 },
    });
    expect(eq({ ...base, mood_checks: [...base.mood_checks, check(on("2026-12-02"))] }, ZONE, at("2026-12-05"))?.parts.reframing).toBe(0);
  });

  it("sees a calm entry about an old pattern as a win too, but not twice", () => {
    const calm = check({ ...on("2026-12-02"), side: "good", id: "calm" }, { pattern: "unheard" });
    const all = { ...base, mood_checks: [...base.mood_checks, calm] };
    expect(eq(all, ZONE, at("2026-12-05"))?.parts.reframing).toBe(6);
    expect(eq({ ...all, wins: [win({ ...on("2026-12-02"), situation_id: "calm" })] }, ZONE, at("2026-12-05"))?.parts.reframing).toBe(6);
  });

  it("knows how it was a week ago: later things are left out", () => {
    const all = { ...base, mood_checks: days(1, 12).flatMap(four), wins: [win(on("2026-12-11"))], situations: [hard(24 * 7)] };
    const before = eq(all, ZONE, at("2026-12-05"))!;
    expect(before.parts).toEqual({ awareness: 25, recovery: 4, expression: null, reframing: null });
  });
});

describe("when it gets hard", () => {
  const tough = (day: string, time: string) => check(on(day, time));
  it("needs five hard moments in 30 days", () => {
    expect(hardTimes(days(1, 4).map((d) => tough(d, "15:00")), "2026-12-10", ZONE)).toBeNull();
    expect(hardTimes(days(1, 5).map((d) => tough(d, "15:00")), "2027-01-20", ZONE)).toBeNull();
    expect(hardTimes(days(1, 5).map((d) => check({ ...on(d), is_private: true })), "2026-12-10", ZONE)).toBeNull();
  });

  it("puts each one in its part of the day and its weekday, Monday first", () => {
    const all = [
      tough("2026-12-01", "15:00"), // Tuesday
      tough("2026-12-08", "15:30"),
      tough("2026-12-08", "16:00"),
      check({ local_date: "2026-12-06", created_at: at("2026-12-07", "00:30").toISOString() }), // Sunday's evening
      tough("2026-12-02", "09:00"),
      check({ ...on("2026-12-02"), side: "good" }),
    ];
    const found = hardTimes(all, "2026-12-10", ZONE)!;
    expect(found.cells).toEqual({
      morning: [0, 0, 1, 0, 0, 0, 0],
      afternoon: [0, 3, 0, 0, 0, 0, 0],
      evening: [0, 0, 0, 0, 0, 0, 0],
      night: [0, 0, 0, 0, 0, 0, 1],
    });
    expect(found).toMatchObject({ good: 1, tough: 5, most: "Mostly on Tuesday afternoons." });
  });

  it("names day and part together only when most of them were just then", () => {
    const most = (...all: [string, string][]) => hardTimes(all.map(([d, t]) => tough(d, t)), "2026-12-10", ZONE)?.most;
    // Three Mondays and three mornings, but only one Monday morning.
    expect(most(["2026-11-30", "15:00"], ["2026-12-07", "15:00"], ["2026-12-07", "09:00"], ["2026-12-01", "09:00"], ["2026-12-02", "09:00"])).toBe(
      "Mostly in the morning.",
    );
    const mondays: [string, string][] = ["09:00", "10:00", "15:00", "16:00", "18:00", "19:00"].map((time) => ["2026-12-07", time]);
    expect(most(...mondays, ["2026-12-01", "09:00"], ["2026-12-02", "09:00"], ["2026-12-03", "09:00"])).toBe("Mostly on Mondays.");
  });

  it("says it in plain words, or that there is no clear time", () => {
    const most = (...all: [string, string][]) => hardTimes(all.map(([d, t]) => tough(d, t)), "2026-12-10", ZONE)?.most;
    expect(most(["2026-12-01", "15:00"], ["2026-12-02", "15:00"], ["2026-12-03", "15:00"], ["2026-12-04", "09:00"], ["2026-12-05", "09:00"])).toBe(
      "Mostly in the afternoon.",
    );
    expect(most(["2026-12-01", "22:00"], ["2026-12-02", "22:00"], ["2026-12-03", "22:00"], ["2026-12-04", "09:00"], ["2026-12-05", "09:00"])).toBe(
      "Mostly at night.",
    );
    expect(most(["2026-12-01", "09:00"], ["2026-12-01", "15:00"], ["2026-12-08", "18:00"], ["2026-12-04", "09:00"], ["2026-12-05", "22:00"])).toBe(
      "Mostly on Tuesdays.",
    );
    expect(most(["2026-12-01", "09:00"], ["2026-12-02", "15:00"], ["2026-12-03", "18:00"], ["2026-12-04", "09:00"], ["2026-12-05", "22:00"])).toBe(
      "No clear time so far.",
    );
  });
});
