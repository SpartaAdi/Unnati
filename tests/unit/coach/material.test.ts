import { describe, expect, it } from "vitest";
import { readAsk } from "@/lib/coach/asks";
import { eveningAsk, goodAsk, type Material, maySend, toughAsk, weekAsk } from "@/lib/coach/material";
import { check, situation } from "./make";

const SINCE = "2026-12-20T00:00:00.000Z";
const DAY = "2026-12-21";
const words = { note: "He cut me off", created_at: "2026-12-21T06:00:00.000Z", is_private: false };
const all = (fields: Partial<Material> = {}): Material => ({
  checks: [],
  situations: [],
  sprint: null,
  cards: [],
  since: SINCE,
  timeZone: "Asia/Kolkata",
  ...fields,
});

describe("what may be sent", () => {
  it("is an entry written after he said yes", () => {
    expect(maySend(check(words), SINCE)).toBe(true);
    expect(maySend(check({ ...words, created_at: SINCE }), SINCE)).toBe(true);
  });
  it.each<[string, ReturnType<typeof check>, string | null]>([
    ["he has not said yes", check(words), null],
    ["it was written a second before", check({ ...words, created_at: "2026-12-19T23:59:59.000Z" }), SINCE],
    ["it is private", check({ ...words, is_private: true }), SINCE],
    ["he keeps it here", check(words, { kept: true }), SINCE],
    ["Gemini saw danger", check(words, { danger: "yes" }), SINCE],
    ["he said it was not danger", check(words, { danger: "no" }), SINCE],
    ["there are no words", check({ ...words, note: "  " }), SINCE],
    ["it is a tap without words", check({ ...words, note: null }), SINCE],
    ["the word list has learned since", check({ ...words, note: "I want to end my life" }), SINCE],
  ])("is not one when %s", (_, entry, since) => expect(maySend(entry, since)).toBe(false));
});

describe("one entry", () => {
  const sprint = {
    pillar: "career",
    starts_on: "2026-12-20",
    feeling_shifts: [{ from: "unheard", to: "Grounded", how: "If I'm cut off, I finish." }],
  } as Material["sprint"];
  it("goes with what the app knows, and nothing that says who or when", () => {
    const entry = check({ ...words, emotion: "Low" }, { pattern: "unheard" });
    const missed = check({ ...words, note: "Old words" }, {
      reply: {
        feeling: "Low", under: "a", fact: "b", story: "c", now: "breath", way: "let_go", words: "d", pattern: "unfair", missed: true,
      },
    });
    const cards = [
      { local_date: "2026-12-20", practice: "walk", practice_done: true },
      { local_date: DAY, practice: "breaths", practice_done: null },
      { local_date: "2026-12-22", practice: "door", practice_done: null },
    ] as Material["cards"];
    const made = toughAsk(entry, all({ checks: [missed, entry], sprint, cards }), DAY)!;
    expect(made.read).toEqual([entry.id]);
    expect(made.ask).toMatchObject({
      kind: "tough",
      text: "He cut me off",
      feeling: "Low",
      pattern: "unheard",
      known: {
        plan: ["If I'm cut off, I finish."],
        missed: [{ pattern: "unfair", way: "let_go" }],
        practice: { key: "breaths", done: null },
      },
    });
    const sent = JSON.stringify(made.ask);
    expect(sent).not.toMatch(/2026|Old words/);
    expect(sent).not.toContain(entry.id);
    expect(readAsk(JSON.parse(sent))).not.toBeNull();
  });
  it("never says that he named a feeling which the app only guessed", () =>
    expect(toughAsk(check({ ...words, emotion: "Frustrated" }, { pattern: "unheard" }), all(), DAY)!.ask.feeling).toBeNull());
  it("leaves out a feeling that is not one of the app's", () =>
    expect(goodAsk(check({ ...words, side: "good", emotion: "zebra" }), all(), DAY)!.ask).toMatchObject({ kind: "good", feeling: null }));
  it("is not made for one that may not be sent", () => {
    expect(toughAsk(check(words, { kept: true }), all(), DAY)).toBeNull();
    expect(goodAsk(check(words), all({ since: null }), DAY)).toBeNull();
  });
});

describe("the evening and the week", () => {
  const at = (day: string, time: string, note: string, more: Parameters<typeof check>[0] = {}, about: Parameters<typeof check>[1] = {}) =>
    check({ note, local_date: day, created_at: new Date(`${day}T${time}:00+05:30`).toISOString(), is_private: false, ...more }, about);
  const morning = at(DAY, "09:00", "First");
  const night = at(DAY, "23:30", "Second");
  const late = at(DAY, "23:59", "After midnight", { created_at: "2026-12-21T19:00:00.000Z" });
  const before = at("2026-12-20", "14:00", "Third", { side: "good" });
  const kept = at(DAY, "13:00", "Kept", {}, { kept: true });
  const old = at("2026-12-12", "14:00", "Nine days old");
  const early = { since: "2026-12-01T00:00:00.000Z" };

  it("are the newest first, with when they were in words", () => {
    const made = eveningAsk(all({ checks: [before, morning, night, late] }), DAY)!;
    expect((made.ask as { lines: unknown[] }).lines).toEqual([
      { when: "today, night", side: "tough", feeling: null, text: "After midnight" },
      { when: "today, night", side: "tough", feeling: null, text: "Second" },
      { when: "today, morning", side: "tough", feeling: null, text: "First" },
      { when: "yesterday, afternoon", side: "good", feeling: null, text: "Third" },
    ]);
    expect(made.read).toEqual([late.id, night.id, morning.id, before.id]);
    expect(readAsk(JSON.parse(JSON.stringify(made.ask)))).not.toBeNull();
  });
  it("reach back 7 and 30 days", () => {
    const checks = [at("2026-11-21", "10:00", "Thirty-one"), at("2026-11-22", "10:00", "Thirty"), old, at("2026-12-15", "10:00", "Seven")];
    const long = { checks, since: "2026-01-01T00:00:00.000Z" };
    expect(eveningAsk(all(long), DAY)!.read).toEqual([checks[3].id]);
    expect(weekAsk(all(long), DAY)!.read).toEqual([checks[3].id, checks[2].id, checks[1].id]);
  });
  it("carry how it went, but only with an entry that goes", () => {
    const situations = [
      situation({ mood_check_id: morning.id, outcome: "We talked", words: "Can I finish?", status: "closed" }),
      situation({ mood_check_id: kept.id, outcome: "Secret outcome", status: "closed" }),
      situation({ mood_check_id: null, outcome: "Nobody's", status: "closed" }),
    ];
    const sent = JSON.stringify(eveningAsk(all({ checks: [morning, kept], situations }), DAY)!.ask);
    expect(sent).toContain("We talked");
    expect(sent).not.toMatch(/Can I finish|Secret|Nobody|Kept|2026|id-/);
  });
  it("are not made when nothing may go", () => {
    expect(eveningAsk(all({ checks: [kept] }), DAY)).toBeNull();
    expect(eveningAsk(all({ checks: [morning], since: null }), DAY)).toBeNull();
    expect(weekAsk(all(early), DAY)).toBeNull();
  });
  it("leave out everything from before a second yes", () => {
    const again = all({ checks: [before, morning, night], since: "2026-12-21T12:00:00.000Z" });
    expect(eveningAsk(again, DAY)!.read).toEqual([night.id]);
  });
  it("stop at 40,000 characters, with whole entries only", () => {
    const checks = Array.from({ length: 40 }, (_, i) => at(DAY, `10:${10 + i}`, `${i} ${"word ".repeat(290)}`.trim()));
    const made = weekAsk(all({ checks }), DAY)!;
    const { lines } = made.ask as { lines: { text: string }[] };
    expect(lines.length).toBeGreaterThan(20);
    expect(lines.length).toBeLessThan(40);
    expect(lines.reduce((n, l) => n + l.text.length, 0)).toBeLessThanOrEqual(40_000);
    expect(lines[0].text).toBe(checks[39].note);
    expect(lines.every((l) => checks.some((c) => c.note === l.text))).toBe(true);
  });
  it("count nothing that he keeps here", () => {
    const situations = [situation({ mood_check_id: kept.id }), situation({ mood_check_id: morning.id })];
    const { known } = eveningAsk(all({ checks: [morning, kept], situations }), DAY)!.ask as unknown as { known: { digest: object } };
    expect(known.digest).toMatchObject({ tough: 1, open: 1 });
  });
});
