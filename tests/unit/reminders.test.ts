import { describe, expect, it } from "vitest";
import { FEELINGS } from "@/lib/coach/playbook";
import { dueReminder } from "@/lib/reminders/due";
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

describe("what it says", () => {
  const origin = "https://unnati.example";
  const times: Times = [600, 870, 1080, 1260];
  const all = ([0, 1, 2, 3] as Slot[]).map((slot) => reminderMessage(slot, times, origin));

  it("is the question Today asks, and nothing more", () => {
    const text = ({ notification: n }: (typeof all)[number]) => [n.title, n.body, n.navigate];
    expect(all.map(text)).toEqual([
      ["Mood Check", "How is it going so far?", `${origin}/pulse`],
      ["Mood Check", "How has it been since 10?", `${origin}/pulse`],
      ["Mood Check", "How has it been since 2:30?", `${origin}/pulse`],
      ["Close the day", "A few minutes, then rest.", `${origin}/today`],
    ]);
    expect(text(testMessage(origin))).toEqual(["Reminders are on", "This is how they look.", `${origin}/today`]);
  });
  it("is in the format that iPhone can show by itself", () => {
    for (const message of [...all, testMessage(origin)]) {
      expect(message).toMatchObject({ web_push: 8030, notification: { lang: "en", tag: "unnati", mutable: true } });
      expect(message.notification).not.toHaveProperty("app_badge");
    }
  });
  it("never names a feeling", () => {
    const said = JSON.stringify([...all, testMessage(origin)]).toLowerCase();
    for (const feeling of Object.values(FEELINGS).flat()) expect(said).not.toContain(feeling.toLowerCase());
  });
});
