import { describe, expect, it } from "vitest";
import { comesUp } from "@/lib/coach/comes-up";
import { already, isOldPage, isPage, latestFirst, pageDay, timed } from "@/lib/coach/journal";
import { topPatterns } from "@/lib/coach/tally";
import { lastDays, weeks } from "@/lib/coach/timeline";
import { betterTime } from "@/lib/coach/week";
import { asText } from "@/lib/export";
import { activeDays, hardTimes } from "@/lib/progress";
import { DEFAULT_TIMES } from "@/lib/reminders/slots";
import { check } from "./make";

const ZONE = "Asia/Kolkata";
const at = (day: string, time = "16:00") => new Date(`${day}T${time}:00+05:30`);
/** Pasted on 20 December, about `day`. */
const page = (day: string, fields = {}, about = {}) =>
  check({ local_date: day, created_at: at("2026-12-20").toISOString(), source: "journal", note: `The page of ${day}`, ...fields }, { pattern: "unheard", ...about });
const five = ["2026-12-10", "2026-12-12", "2026-12-14", "2026-12-16", "2026-12-18"].map((day) => page(day));

describe("a page from his journal", () => {
  it("has a day and no time, so it says nothing about when it gets hard", () => {
    expect(hardTimes(five, "2026-12-20", ZONE)).toBeNull();
    expect(betterTime(five, DEFAULT_TIMES, "2026-12-20", ZONE)).toBeNull();
    expect(comesUp({ checks: five, situations: [], timeZone: ZONE }, "2026-12-20")).toMatchObject([{ pattern: "unheard", times: 5, part: null }]);
    expect(timed([...five, check()])).toHaveLength(1);
  });
  it("counts on its own day in everything else", () => {
    expect(topPatterns(five, "2026-12-20")).toMatchObject([{ pattern: "unheard", count: 5 }]);
    expect(weeks(five, [], "2026-12-20").map((w) => [w.from, w.tough])).toEqual([["2026-12-14", 3], ["2026-12-07", 2]]);
    expect(lastDays(five, "2026-12-20", 5).map((d) => d.tough)).toEqual([1, 0, 1, 0, 0]);
    expect(activeDays({ mood_checks: five, good_things: [], evenings: [], activities: [] })).toHaveLength(5);
  });
  it("stands under its day, whenever he pasted it", () => {
    const later = check({ local_date: "2026-12-19", created_at: at("2026-12-19", "09:00").toISOString() });
    const evening = check({ local_date: "2026-12-19", created_at: at("2026-12-19", "21:00").toISOString() });
    expect([five[0], later, five[4], evening].sort(latestFirst)).toEqual([evening, later, five[4], five[0]]);
    // The quotes behind a pattern follow the same order.
    expect(comesUp({ checks: [...five].reverse(), situations: [], timeZone: ZONE }, "2026-12-20")[0].entries).toEqual([...five].reverse().map((c) => c.id));
  });
  it("says so in my copy, in the place of a time", () => {
    const none = { app_settings: [], profiles: [], sprints: [], situations: [], good_things: [], evenings: [], daily_cards: [], wins: [], activities: [], ai_use: [], talk: [], facts: [], traits: [], proofs: [] };
    expect(asText({ ...none, mood_checks: [five[4]] }, ZONE, at("2026-12-20"))).toContain("- from my journal, tough, Not heard: The page of 2026-12-18");
  });
});

describe("an old page", () => {
  const old = (day: string, now: Date, fields = {}) => isOldPage(page(day, fields), now, ZONE);
  it("is one from before yesterday", () => {
    expect(["2026-12-20", "2026-12-19", "2026-12-18"].map((day) => old(day, at("2026-12-20")))).toEqual([false, false, true]);
    expect(isPage(page("2026-12-18"))).toBe(true);
    expect(old("2026-12-18", at("2026-12-20"), { source: "check" })).toBe(false);
  });
  it("goes by the evening until 4 am", () => {
    expect(old("2026-12-18", at("2026-12-20", "01:00"))).toBe(false);
    expect(old("2026-12-18", at("2026-12-20", "05:00"))).toBe(true);
  });
});

it("finds the same words again, wherever they are saved", () => {
  expect(already(five, "  The page of 2026-12-14\n")).toBe(five[2]);
  expect(already(five, "The page of 2026-12-1")).toBeUndefined();
  expect(already([check({ note: null })], "")).toBeUndefined();
});

it("names the year only when it is another one", () => {
  expect(pageDay("2026-12-18", "2026-12-20")).toBe("Friday 18 December");
  expect(pageDay("2025-12-18", "2026-12-20")).toBe("Thursday 18 December 2025");
});
