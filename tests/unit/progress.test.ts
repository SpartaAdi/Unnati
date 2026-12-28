import { describe, expect, it } from "vitest";
import { activeDays, daysHere, type Everything, fullWeeks, hardTimes, week } from "@/lib/progress";
import type { RecordOf } from "@/lib/records";
import { check, did, good } from "./coach/make";

const ZONE = "Asia/Kolkata";
const at = (day: string, time = "20:00") => new Date(`${day}T${time}:00+05:30`);
const none: Everything = { mood_checks: [], situations: [], good_things: [], wins: [], evenings: [], daily_cards: [], activities: [] };
const on = (day: string, time = "12:00") => ({ local_date: day, created_at: at(day, time).toISOString() });
const evening = (day: string) => ({ id: day, ...on(day, "21:30"), is_private: false }) as RecordOf<"evenings">;
const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `2026-12-${String(from + i).padStart(2, "0")}`);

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
