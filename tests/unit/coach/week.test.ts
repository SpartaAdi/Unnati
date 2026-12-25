import { describe, expect, it } from "vitest";
import { betterTime, lastSunday, newest, weekToShow } from "@/lib/coach/week";
import { DEFAULT_TIMES, type Times } from "@/lib/reminders/slots";
import { check } from "./make";

const ZONE = "Asia/Kolkata";
// 2026-12-20 is a Sunday.
const at = (time: string, day = "2026-12-20") => new Date(`${day}T${time}:00+05:30`);
const closed = [{ local_date: "2026-12-20" }] as never[];
const wrote = (day: string, time = "12:00", fields = {}) =>
  check({ local_date: day, created_at: at(time, day).toISOString(), note: "They cut me off", ...fields });
const three = [wrote("2026-12-14"), wrote("2026-12-17"), wrote("2026-12-20")];

describe("the Sunday a review is about", () => {
  it("is this one once he closed it, or once it is over", () => {
    expect(lastSunday(at("21:00"), ZONE, [])).toBe("2026-12-13");
    expect(lastSunday(at("21:30"), ZONE, closed)).toBe("2026-12-20");
    expect(lastSunday(at("01:00", "2026-12-21"), ZONE, [])).toBe("2026-12-13"); // Sunday is not over before 4 am
    expect(lastSunday(at("08:00", "2026-12-21"), ZONE, [])).toBe("2026-12-20");
    expect(lastSunday(at("20:00", "2026-12-26"), ZONE, [])).toBe("2026-12-20");
  });
  it("needs three written entries from Monday to Sunday", () => {
    expect(weekToShow(at("21:30"), ZONE, three, closed)).toBe("2026-12-20");
    expect(weekToShow(at("08:00", "2026-12-21"), ZONE, three, [])).toBe("2026-12-20");
    expect(weekToShow(at("20:00", "2026-12-26"), ZONE, three, [])).toBe("2026-12-20");
    expect(weekToShow(at("21:00"), ZONE, three, [])).toBeNull();
    const few = [three.slice(1), [...three.slice(1), wrote("2026-12-13")], [...three.slice(1), wrote("2026-12-21")]];
    const empty = [...three.slice(1), wrote("2026-12-15", "12:00", { note: null })];
    const his = [...three.slice(1), wrote("2026-12-15", "12:00", { is_private: true })];
    for (const checks of [...few, empty, his]) expect(weekToShow(at("22:00", "2026-12-21"), ZONE, checks, [])).toBeNull();
  });
});

describe("a better time", () => {
  const on = (times: string[], fields = {}) => times.map((time, i) => wrote(`2026-12-${15 + i}`, time, fields));
  const ask = (checks: Parameters<typeof betterTime>[0], times: Times = DEFAULT_TIMES) => betterTime(checks, times, "2026-12-20", ZONE);
  const four = on(["15:50", "16:00", "16:05", "16:20"]);

  it("is half an hour before the hard moments", () => {
    expect(ask(four)).toEqual({ slot: 1, to: 930, around: 960 });
  });
  it("needs four, on three days, that are his to count", () => {
    expect(ask([...four.slice(1), { ...four[0], is_private: true }])).toBeNull();
    expect(ask([...four.slice(1), { ...four[0], side: "good" }])).toBeNull();
    expect(ask([...four.slice(1), { ...four[0], source: "evening" }])).toBeNull();
    expect(ask([...four.slice(1), { ...four[0], source: "activity" }])).toBeNull();
    expect(ask([...four.slice(1), wrote("2026-12-06", "16:00")])).toBeNull(); // too long ago
    expect(ask(["15:50", "16:00", "16:05", "16:20"].map((time) => wrote("2026-12-18", time)))).toBeNull();
  });
  it("leaves out what a reminder brought up, and never looks across one", () => {
    expect(ask(on(["14:05", "14:20", "14:35", "14:50"]))).toBeNull();
    expect(ask(on(["17:20", "17:40", "19:05", "19:10"]))).toBeNull();
    expect(ask(four, [600, 930, 1080, 1260])).toBeNull(); // it is there already
  });
  it("finds four before a reminder also when more come after it", () => {
    expect(ask(on(["16:30", "16:40", "17:00", "17:10", "19:05"]))).toEqual({ slot: 2, to: 990, around: 1020 });
  });
  it("never moves the evening, nor two reminders too close together", () => {
    expect(ask(on(["22:10", "22:20", "22:30", "22:40"]))).toBeNull();
    expect(ask(on(["11:10", "11:20", "11:30", "11:40"]), [600, 690, 1080, 1260])).toBeNull();
  });
});

it("finds the newest row that has something to say", () => {
  const rows = [{ patterns: ["unfair"] }, { patterns: [] }, { patterns: null }] as never[];
  expect(newest(rows, "patterns")).toEqual(["unfair"]);
  expect(newest([], "pillar_scores")).toBeNull();
});
