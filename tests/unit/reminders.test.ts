import { describe, expect, it } from "vitest";
import { FEELINGS } from "@/lib/coach/playbook";
import { dueReminder, lastsSeconds } from "@/lib/reminders/due";
import { reminderMessage, testMessage } from "@/lib/reminders/message";
import { DEFAULT_TIMES, type Slot, type Times } from "@/lib/reminders/slots";

const DAY = "2026-12-21";
const at = (time: string) => new Date(`${DAY}T${time}:00+05:30`);

describe("what is due, in India", () => {
  it.each([
    // now, last wrote, repeat, closed, expected [slot, attempt]
    ["09:59", null, null, false, null],
    ["10:00", null, null, false, [0, 0]],
    ["10:29", null, null, false, [0, 0]],
    ["10:30", null, null, false, null],
    ["10:00", "08:30", null, false, null],
    ["10:00", "08:29", null, false, [0, 0]],
    ["10:25", "10:20", null, false, null],
    ["14:00", "10:05", null, false, [1, 0]],
    ["18:00", null, null, false, [2, 0]],
    ["10:09", null, [10, 2], false, [0, 0]],
    ["10:10", null, [10, 2], false, [0, 1]],
    ["10:10", "10:05", [10, 2], false, null],
    ["10:20", null, [10, 2], false, [0, 2]],
    ["10:49", null, [10, 2], false, [0, 2]],
    ["10:50", null, [10, 2], false, null],
    ["10:15", null, [15, 1], false, [0, 1]],
    ["10:44", null, [15, 1], false, [0, 1]],
    ["10:45", null, [15, 1], false, null],
    ["21:00", "20:50", null, false, [3, 0]],
    ["21:00", null, null, true, null],
    ["21:10", null, [5, 2], true, null],
    ["21:10", "21:05", [5, 2], false, [3, 2]],
    ["14:00", null, null, true, [1, 0]],
  ] as const)("%s, wrote %s, repeat %j, closed %s", (now, wrote, repeat, closed, expected) => {
    const due = dueReminder({
      now: at(now),
      timeZone: "Asia/Kolkata",
      times: DEFAULT_TIMES,
      repeat: repeat && { minutes: repeat[0], count: repeat[1] },
      lastWrote: wrote ? at(wrote) : null,
      closed: closed ? [DAY] : ["2026-12-20"],
    });
    expect(due).toEqual(expected && { date: DAY, slot: expected[0], attempt: expected[1] });
  });
});

it("leaves out a check-in he removed, also its repeats, and keeps the others in their places", () => {
  const due = (now: string) =>
    dueReminder({ now: at(now), timeZone: "Asia/Kolkata", times: [600, null, null, 1260], repeat: { minutes: 10, count: 2 }, lastWrote: null, closed: [] });
  expect(["10:00", "14:00", "14:10", "18:00", "21:00"].map((now) => due(now)?.slot ?? null)).toEqual([0, null, null, null, 3]);
});

it("follows his time zone, and names the day there", () => {
  const due = (now: string, timeZone: string) =>
    dueReminder({ now: new Date(now), timeZone, times: DEFAULT_TIMES, repeat: null, lastWrote: null, closed: [] });
  expect(due("2026-12-21T02:00:00Z", "Asia/Singapore")).toEqual({ date: "2026-12-21", slot: 0, attempt: 0 });
  expect(due("2026-12-21T20:00:00Z", "Pacific/Auckland")).toBeNull();
  expect(due("2026-12-21T21:00:00Z", "Pacific/Auckland")).toEqual({ date: "2026-12-22", slot: 0, attempt: 0 });
});

it("lets the repeats of a late evening go on after midnight, for the day they are about", () => {
  const due = (now: string, closed: string[] = []) =>
    dueReminder({
      now: new Date(now),
      timeZone: "Asia/Kolkata",
      times: [600, 840, 1080, 1425],
      repeat: { minutes: 15, count: 2 },
      lastWrote: null,
      closed,
    });
  expect(due("2026-12-21T23:50:00+05:30")).toEqual({ date: DAY, slot: 3, attempt: 0 });
  expect(due("2026-12-22T00:05:00+05:30")).toEqual({ date: DAY, slot: 3, attempt: 1 });
  expect(due("2026-12-22T00:20:00+05:30")).toEqual({ date: DAY, slot: 3, attempt: 2 });
  expect(due("2026-12-22T00:45:00+05:30")).toBeNull();
  // Closed at ten to twelve or just after midnight: it is the same evening.
  expect(due("2026-12-22T00:05:00+05:30", [DAY])).toBeNull();
});

describe("how long one waits for a Mac that sleeps, or a browser that is closed", () => {
  const lasts = (now: string, slot: Slot, times: Times = DEFAULT_TIMES) =>
    lastsSeconds({ now: at(now), timeZone: "Asia/Kolkata", times, slot }) / 60;
  it("three hours", () => {
    expect([lasts("10:00", 0), lasts("14:00", 1), lasts("14:20", 1)]).toEqual([180, 180, 180]);
  });
  it("but never into the next one, or long into the night", () => {
    expect([lasts("11:20", 0), lasts("18:10", 2), lasts("21:00", 3), lasts("23:00", 3)]).toEqual([160, 170, 180, 60]);
    expect(lasts("10:00", 0, [600, 660, 1080, 1260])).toBe(60);
    expect([lasts("18:30", 0, [1110, null, null, 1260]), lasts("10:00", 0, [600, null, 700, 1260])]).toEqual([150, 100]);
    expect([lasts("23:50", 3, [600, 840, 1080, 1425]), lasts("00:15", 3, [600, 840, 1080, 1425])]).toEqual([60, 60]);
  });
});

describe("what it says", () => {
  const SINCE = "How have you been since 10:05 am today?";
  const all = ([0, 1, 2, 3] as Slot[]).map((slot) => reminderMessage(slot, SINCE));

  it("is the question Today asks, and nothing more", () => {
    // Nothing else either. With `web_push: 8030`, Safari would load the page on a tap and close the box he is writing in.
    expect(all).toEqual([
      { title: "Mood Check", body: SINCE, open: "/pulse" },
      { title: "Mood Check", body: SINCE, open: "/pulse" },
      { title: "Mood Check", body: SINCE, open: "/pulse" },
      { title: "Close the day", body: "A few minutes, then rest.", open: "/today" },
    ]);
    expect(testMessage).toEqual({ title: "Reminders are on", body: "This is how they look.", open: "/today" });
  });
  it("speaks of the week on a Sunday evening, whether he wants to look back or not", () => {
    expect(reminderMessage(3, SINCE, true)).toEqual({ title: "Your week", body: "Look back on it for ten minutes, or just close the day.", open: "/today" });
    for (const slot of [0, 1, 2] as const) expect(reminderMessage(slot, SINCE, true)).toEqual(all[slot]);
  });
  it("never names a feeling", () => {
    const said = JSON.stringify([...all, reminderMessage(3, SINCE, true), testMessage]).toLowerCase();
    for (const feeling of Object.values(FEELINGS).flat()) expect(said).not.toMatch(new RegExp(`\\b${feeling}\\b`, "i"));
  });
});
