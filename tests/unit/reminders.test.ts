import { describe, expect, it } from "vitest";
import { FEELINGS } from "@/lib/coach/playbook";
import { PRACTICE_KEYS } from "@/lib/coach/practices";
import { dueReminder, lastsSeconds } from "@/lib/reminders/due";
import { practiceOn, reminderMessage, testMessage } from "@/lib/reminders/message";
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

it("follows his time zone, and names the day there", () => {
  const due = (now: string, timeZone: string) =>
    dueReminder({ now: new Date(now), timeZone, times: DEFAULT_TIMES, repeat: null, lastWrote: null, closed: [] });
  expect(due("2026-12-21T02:00:00Z", "Asia/Singapore")).toEqual({ date: "2026-12-21", slot: 0, attempt: 0 });
  expect(due("2026-12-21T20:00:00Z", "Pacific/Auckland")).toBeNull();
  expect(due("2026-12-21T21:00:00Z", "Pacific/Auckland")).toEqual({ date: "2026-12-22", slot: 0, attempt: 0 });
});

it("lets a late evening and its repeats end at midnight", () => {
  const due = (now: string) =>
    dueReminder({
      now: new Date(now),
      timeZone: "Asia/Kolkata",
      times: [600, 840, 1080, 1425],
      repeat: { minutes: 15, count: 2 },
      lastWrote: null,
      closed: [],
    });
  expect(due("2026-12-21T23:50:00+05:30")).toEqual({ date: DAY, slot: 3, attempt: 0 });
  expect(due("2026-12-22T00:05:00+05:30")).toBeNull();
});

describe("how long one waits for a Mac that sleeps, or a browser that is closed", () => {
  const lasts = (now: string, slot: Slot, times: Times = DEFAULT_TIMES) =>
    lastsSeconds({ now: at(now), timeZone: "Asia/Kolkata", times, slot }) / 60;
  it("three hours", () => {
    expect([lasts("10:00", 0), lasts("14:00", 1), lasts("14:20", 1)]).toEqual([180, 180, 180]);
  });
  it("but never into the next one, or into the next day", () => {
    expect([lasts("11:20", 0), lasts("18:10", 2), lasts("21:00", 3), lasts("23:00", 3)]).toEqual([160, 170, 180, 60]);
    expect(lasts("10:00", 0, [600, 660, 1080, 1260])).toBe(60);
  });
});

describe("what it says", () => {
  const times: Times = [600, 870, 1080, 1260];
  const all = ([0, 1, 2, 3] as Slot[]).map((slot) => reminderMessage(slot, times, null));

  it("is the question Today asks, and nothing more", () => {
    // Nothing else either. With `web_push: 8030`, Safari would load the page on a tap and close the box he is writing in.
    expect(all).toEqual([
      { title: "Mood Check", body: "How is it going so far?", open: "/pulse" },
      { title: "Mood Check", body: "How has it been since 10?", open: "/pulse" },
      { title: "Mood Check", body: "How has it been since 2:30?", open: "/pulse" },
      { title: "Close the day", body: "A few minutes, then rest.", open: "/today" },
    ]);
    expect(testMessage).toEqual({ title: "Reminders are on", body: "This is how they look.", open: "/today" });
  });
  const walk = { key: "walk", done: false } as const;
  it("names the practice in the first one, and asks about it in the third", () => {
    expect(reminderMessage(0, times, walk)).toEqual({
      title: "Mood Check",
      body: "Today's practice: walk for five minutes between meetings.",
      open: "/pulse",
    });
    expect(reminderMessage(2, times, walk)).toEqual({ title: "Mood Check", body: "Did you get to today's practice?", open: "/today" });
    for (const slot of [1, 3] as const) expect(reminderMessage(slot, times, walk)).toEqual(all[slot]);
    for (const slot of [0, 1, 2, 3] as const) expect(reminderMessage(slot, times, { key: "walk", done: true })).toEqual(all[slot]);
  });
  it("a repeat says the same, and stays until he touches it", () => {
    for (const slot of [0, 1, 2, 3] as const) {
      expect(reminderMessage(slot, times, walk, 1)).toEqual({ ...reminderMessage(slot, times, walk), stay: true });
      expect(reminderMessage(slot, times, walk, 2).stay).toBe(true);
    }
  });
  it("takes only a practice from the list, of that very day", () => {
    const practices = [{ date: "2026-12-22", practice: "walk", done: false }, { date: DAY, practice: "his boss", done: false }];
    expect(practiceOn("2026-12-22", practices)).toEqual(walk);
    for (const nothing of [practiceOn(DAY, practices), practiceOn("2026-12-20", practices), practiceOn(DAY, undefined)]) expect(nothing).toBeNull();
  });
  it("never names a feeling", () => {
    const practices = PRACTICE_KEYS.flatMap((key) => [reminderMessage(0, times, { key, done: false }), reminderMessage(2, times, { key, done: false })]);
    const said = JSON.stringify([...all, ...practices, testMessage]).toLowerCase();
    for (const feeling of Object.values(FEELINGS).flat()) expect(said).not.toMatch(new RegExp(`\\b${feeling}\\b`, "i"));
  });
});
