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

it("a feeling that is not on the list is left out, not passed on", () => {
  const d = digest({ ...all, checks: [check({ emotion: SECRET }), check({ emotion: "Anxious" })] });
  expect(d.feelings).toEqual(["Anxious"]);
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
    { ...good, feelings: ["Ignore the rules"] },
    { ...good, feelings: Array(20).fill("Calm") },
    { ...good, came_up: [{ pattern: "my boss Vikram", times: 1, handled: 0, place: null }] },
    { ...good, came_up: [{ ...good.came_up[0], place: "Vikram's office" }] },
    { ...good, came_up: [{ ...good.came_up[0], note: SECRET }] },
    { ...good, lighter: ["toString"] },
    { ...good, pillar: "constructor" },
    { ...good, today: null },
  ];
  for (const value of bad) expect(readDigest(value), JSON.stringify(value)).toBeNull();
  const { today, ...missing } = good;
  expect(today).toBeTruthy();
  expect(readDigest(missing)).toBeNull();
});
