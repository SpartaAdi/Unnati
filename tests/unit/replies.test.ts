import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropWaiting, addWaiting, tried, waitingReplies } from "@/lib/coach/meter";
import { timesToday, withoutDanger, withReply } from "@/lib/coach/replies";
import { usable } from "@/lib/coach/tally";
import { check } from "./coach/make";
import { ANSWERS } from "./coach/ask-samples";
import type { ToughReply } from "@/lib/coach/asks";
import { memoryStorage } from "./memory-storage";

const NOTE = "He cut me off";
const tough = ANSWERS.tough as ToughReply;
const entry = (more: Parameters<typeof check>[0] = {}, about: Parameters<typeof check>[1] = {}) =>
  check({ note: NOTE, emotion: "Low", is_private: false, ...more }, { pattern: "unfair", ...about });
const back = { note: NOTE, answer: tough, reads: true, guess: "Low" };

describe("a reply lands on its entry", () => {
  it("with Gemini's feeling and pattern, which teach the reader nothing", () => {
    const fields = withReply(entry(), back)!;
    expect(fields).toMatchObject({ emotion: "Frustrated", review: { pattern: "unheard", reply: tough } });
    expect(fields.review?.told).toBeUndefined();
    expect(fields.is_private).toBeUndefined();
  });
  it("but what he said himself stays", () => {
    const fields = withReply(entry({ emotion: "Anxious" }, { told: true }), back)!;
    expect(fields).toMatchObject({ emotion: "Anxious", review: { pattern: "unfair", told: true, reply: tough } });
    expect(withReply(entry({}, { pattern: null, told: true }), back)!.review?.pattern).toBeNull();
  });
  it("and an answer without a pattern leaves the app's own", () =>
    expect(withReply(entry(), { ...back, answer: { ...tough, pattern: null } })!.review?.pattern).toBe("unfair"));
  it.each<[string, ReturnType<typeof check> | undefined]>([
    ["is gone", undefined],
    ["has other words now", entry({ note: "He cut me off again" })],
    ["is private", entry({ is_private: true })],
    ["stays here", entry({}, { kept: true })],
    ["is a good one now", entry({ side: "good" })],
    ["has its reply", entry({}, { reply: tough })],
  ])("never when it %s", (_, now) => expect(withReply(now, back)).toBeNull());
  it("never after he switched it off, or on again later", () => {
    expect(withReply(entry(), { ...back, reads: false })).toBeNull();
  });
  it("a second time only after he answered the question in the first", () => {
    const asked = { question: tough.ask!, answer: "That I need a week" };
    const { ask: _, ...second } = { ...tough, under: "tired" };
    const again = { ...back, answer: second };
    expect(withReply(entry({}, { reply: tough }), again)).toBeNull();
    expect(withReply(entry({}, { reply: tough, back: asked }), again)).toMatchObject({ review: { back: asked, reply: { under: "tired" } } });
    // The second one asks nothing, so there is never a third.
    expect(withReply(entry({}, { reply: second, back: asked }), again)).toBeNull();
  });
  it("never loses his answer to a question, also when it was about danger", () => {
    const asked = { question: tough.ask!, answer: "It went on for years" };
    const hidden = withReply(entry({}, { reply: tough, back: asked }), { ...back, answer: { danger: true } })!;
    expect(hidden).toMatchObject({ is_private: true, review: { danger: "yes", back: asked } });
    expect(hidden.review?.reply).toBeUndefined();
    const again = withoutDanger({ ...entry(), ...hidden }, { pattern: "unheard", place: "work", strength: 2, feeling: "Frustrated" });
    expect(again).toMatchObject({ is_private: false, review: { danger: "no", back: asked } });
  });
  it("makes the entry private when Gemini saw danger, on either side", () => {
    for (const side of ["tough", "good"] as const)
      expect(withReply(entry({ side }), { ...back, answer: { danger: true } })).toEqual({
        emotion: null,
        is_private: true,
        review: { pattern: null, place: null, strength: 1, step: null, lighter: null, danger: "yes" },
      });
  });
  it("adds nothing when only danger was asked about", () => {
    expect(withReply(entry(), { ...back, dangerOnly: true })).toBeNull();
    expect(withReply(entry(), { ...back, dangerOnly: true, answer: { danger: true } })).toMatchObject({ is_private: true });
  });
  it("to a good entry adds one line", () =>
    expect(withReply(entry({ side: "good", emotion: "Calm" }, { pattern: null }), { ...back, answer: ANSWERS.good })).toMatchObject({
      emotion: "Calm",
      review: { pattern: null, reply: ANSWERS.good },
    }));
});

it("a false alarm takes the entry back, and it is never sent", () => {
  const fields = withoutDanger(entry({ is_private: true, emotion: null }, { danger: "yes" }), { pattern: "unheard", place: "work", strength: 2, feeling: "Frustrated" });
  expect(fields).toMatchObject({ is_private: false, emotion: "Frustrated", review: { danger: "no", pattern: "unheard" } });
});

it("counts how often the same thing came up on one day", () => {
  const unheard = () => check({}, { pattern: "unheard" });
  const last = unheard();
  const others = [
    unheard(),
    check({}, { pattern: "unfair" }),
    check({ local_date: "2026-12-20" }, { pattern: "unheard" }),
    check({ side: "good" }, { pattern: "unheard" }),
    check({ is_private: true }, { pattern: "unheard" }),
    check({ source: "activity" }, { pattern: "unheard" }),
    // About the whole day, so maybe about one of the others.
    check({ source: "journal" }, { pattern: "unheard" }),
  ];
  expect(timesToday([...others, last], last)).toBe(2);
  expect(timesToday(others, check({}, { pattern: null }))).toBe(0);
  expect(timesToday([...others, last], check({ source: "activity" }, { pattern: "unheard" }))).toBe(0);
});

describe("an answer made from several entries", () => {
  const a = entry();
  const b = entry();
  it("holds while each of them is there and may be sent", () => {
    expect(usable({ read: [a.id, b.id] }, [a, b])).toBe(true);
    expect(usable({ read: [a.id, b.id] }, [a])).toBe(false);
    expect(usable({ read: [a.id] }, [{ ...a, is_private: true }])).toBe(false);
    expect(usable({ read: [a.id] }, [entry({ id: a.id }, { kept: true })])).toBe(false);
    expect(usable(null, [a])).toBe(false);
  });
});

describe("replies on the way", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());
  const now = new Date("2026-12-21T06:00:00.000Z");
  it("are asked three times in all, within 12 hours", () => {
    addWaiting("a", { now });
    addWaiting("b", { now, dangerOnly: true });
    expect(waitingReplies(now)).toEqual({ a: { at: now.toISOString(), tries: 0 }, b: { at: now.toISOString(), tries: 0, dangerOnly: true } });
    tried("a");
    tried("a");
    expect(Object.keys(waitingReplies(now))).toEqual(["a", "b"]);
    tried("a");
    expect(Object.keys(waitingReplies(now))).toEqual(["b"]);
    expect(waitingReplies(new Date("2026-12-21T18:00:01.000Z"))).toEqual({});
    dropWaiting("b");
    expect(waitingReplies(now)).toEqual({});
  });
});
