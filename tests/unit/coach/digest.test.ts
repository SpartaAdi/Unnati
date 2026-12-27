import { expect, it } from "vitest";
import { digest, digestLines, readDigest } from "@/lib/coach/digest";
import { check, situation } from "./make";

const TODAY = "2026-12-21";
const SECRET = "zebrafish Vikram quarterly";
const all = {
  checks: [
    check({ note: SECRET, emotion: "Frustrated" }, { pattern: "unheard", place: "work", step: "move", lighter: true }),
    check({ note: SECRET, emotion: "Frustrated", local_date: "2026-12-20" }, { pattern: "unheard", place: "work" }),
    check({ note: SECRET, side: "good", emotion: "Calm" }),
    check({ note: SECRET, is_private: true, emotion: "Low" }, { pattern: "worried" }),
    check({ note: SECRET, local_date: "2026-11-01" }, { pattern: "unfair" }),
  ],
  situations: [situation({ note: SECRET, words: SECRET }), situation({ note: SECRET, is_private: true })],
  sprint: { pillar: "career" as const, starts_on: "2026-12-18", result: SECRET, feeling_shifts: [{ from: "unheard", to: "Heard", how: SECRET }] },
  date: TODAY,
};

it("holds counts and labels, and none of his words", () => {
  const d = digest(all);
  expect(d).toMatchObject({
    good: 1,
    tough: 2,
    today: { good: 1, tough: 1 },
    came_up: [{ pattern: "unheard", times: 2, handled: 0, place: "work" }],
    open: 1,
    pillar: "career",
    day: 4,
  });
  const sent = `${JSON.stringify(d)} ${digestLines(d).join(" ")}`;
  for (const word of SECRET.split(" ")) expect(sent).not.toContain(word);
  expect(sent).not.toMatch(/worried|unfair|Low/); // private, and too long ago
});

it("a feeling in his own words is counted like the others", () => {
  const d = digest({ ...all, checks: [check({ emotion: "Left out" }), check({ emotion: "Left out" }), check({ emotion: "Anxious" })] });
  expect(d.feelings).toEqual(["Left out", "Anxious"]);
  expect(readDigest(JSON.parse(JSON.stringify(d)))).toEqual(d);
});

it("reads as plain sentences", () => {
  expect(digestLines(digest(all))).toEqual(
    expect.arrayContaining([
      "Last 14 days: 1 good, 2 tough.",
      "Today: 1 good, 1 tough.",
      "Not heard: 2 times, mostly at work.",
      "Working on: Career, day 4 of 30.",
      "Still open: 1.",
    ]),
  );
});

it("tells the last two days, what moves, and the weeks apart", () => {
  const hard = (local_date: string, pattern: "unheard" | "replaying" | null, n: number) =>
    Array.from({ length: n }, () => check({ note: SECRET, local_date }, { pattern }));
  const d = digest({
    checks: [
      ...hard("2026-12-21", "unheard", 2), ...hard("2026-12-20", null, 1), check({ side: "good", local_date: "2026-12-20" }),
      ...hard("2026-12-17", "unheard", 2), ...hard("2026-12-10", "replaying", 3), ...hard("2026-11-10", "replaying", 1),
      check({ local_date: "2026-12-21", is_private: true }, { pattern: "unfair" }),
      check({ local_date: "2026-12-21" }, { pattern: "unfair", kept: true }),
    ],
    situations: [], sprint: null, date: TODAY,
  });
  expect(d.lately).toEqual({ good: 1, tough: 3, came_up: [{ pattern: "unheard", times: 2 }], other: 1 });
  expect(d.moves).toEqual([{ pattern: "unheard", now: 4, before: 0 }, { pattern: "replaying", now: 0, before: 3 }]);
  expect(d.weeks).toEqual([
    { good: 0, tough: 2, top: "unheard", hours: null },
    { good: 1, tough: 3, top: "unheard", hours: null },
    { good: 0, tough: 3, top: "replaying", hours: null },
    { good: 0, tough: 1, top: "replaying", hours: null },
  ]);
  expect(readDigest(JSON.parse(JSON.stringify(d)))).toEqual(d);
  expect(digestLines(d)).toEqual(expect.arrayContaining([
    "Today and yesterday: 1 good, 3 tough. Not heard 2 times. 1 hard moment fits no pattern.",
    "The last 7 days next to the 7 before: Not heard 4 times, was 0. Replaying 0 times, was 3.",
    "Week by week, the newest first: 0 good and 2 tough, most often Not heard; 1 good and 3 tough, most often Not heard; 0 good and 3 tough, most often Replaying; 0 good and 1 tough, most often Replaying.",
  ]));
  expect(JSON.stringify(d)).not.toMatch(/zebrafish|unfair|2026/);
});

it("one time is not 'mostly'", () => {
  const d = digest({ ...all, checks: [check({}, { pattern: "unheard", place: "home" })] });
  expect(digestLines(d)).toContain("Not heard: once, at home.");
});

it("accepts its own digest and nothing else", () => {
  const good = JSON.parse(JSON.stringify(digest(all)));
  expect(readDigest(good)).toEqual(good);
  const bad: unknown[] = [
    null,
    "text",
    [],
    { ...good, note: "extra" },
    { ...good, good: "1" },
    { ...good, good: -1 },
    { ...good, tough: 1.5 },
    { ...good, tough: 1e9 },
    { ...good, feelings: ["a".repeat(61)] },
    { ...good, feelings: ["I want to end my life"] },
    { ...good, feelings: Array(20).fill("Calm") },
    { ...good, came_up: [{ pattern: "my boss Vikram", times: 1, handled: 0, place: null }] },
    { ...good, came_up: [{ ...good.came_up[0], place: "Vikram's office" }] },
    { ...good, came_up: [{ ...good.came_up[0], note: SECRET }] },
    { ...good, lighter: ["toString"] },
    { ...good, pillar: "constructor" },
    { ...good, today: null },
    { ...good, lately: { ...good.lately, note: SECRET } },
    { ...good, lately: { ...good.lately, came_up: [{ pattern: SECRET, times: 1 }] } },
    { ...good, moves: [{ pattern: "unheard", now: "4", before: 1 }] },
    { ...good, weeks: [{ good: 1, tough: 1, top: SECRET, hours: null }] },
    { ...good, weeks: Array(9).fill({ good: 1, tough: 1, top: null, hours: null }) },
  ];
  for (const value of bad) expect(readDigest(value), JSON.stringify(value)).toBeNull();
  const { today, ...missing } = good;
  expect(today).toBeTruthy();
  expect(readDigest(missing)).toBeNull();
});
