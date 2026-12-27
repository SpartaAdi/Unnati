import { describe, expect, it } from "vitest";
import { answering, backNow, choose, chosen, emptyNow, setRight, switchTo } from "@/lib/coach/who";
import { settings, used } from "./make";

const YES = { gemini_since: "2026-12-24T09:00:00.000Z", gemini_answered_at: "2026-12-24T09:00:00.000Z" };
const NO = { gemini_since: null, gemini_answered_at: "2026-12-24T09:00:00.000Z" };
const AT = "2026-12-28T05:00:00.000Z";

describe("who answers", () => {
  it("is Claude after his yes, also when he was never asked", () => {
    expect(answering(settings(YES), "2026-12-28")).toBe("claude");
    expect(answering(settings(), "2026-12-28")).toBe("claude");
    expect(answering(undefined, "2026-12-28")).toBe("claude");
  });

  it("is nobody after a no, whatever else is saved", () => {
    const saved = settings({ ...NO, ai: { who: "gemini", instead: { who: "gemini", until: "2027-01-21", why: "chosen" } } });
    expect(chosen(saved)).toBe("nobody");
    expect(answering(saved, "2026-12-28")).toBe("nobody");
  });

  it("choosing one starts the reading again, so that the older app obeys too", () => {
    expect(choose("nobody", settings(YES), AT)).toEqual({ gemini_since: null, gemini_answered_at: AT });
    expect(choose("gemini", settings(NO), AT)).toEqual({ gemini_since: AT, gemini_answered_at: AT, ai: { who: "gemini", instead: null } });
    expect(choose("claude", settings(YES), AT)).toEqual({ gemini_since: YES.gemini_since, gemini_answered_at: AT, ai: { who: "claude", instead: null } });
  });

  it("goes back to Claude by itself on the day of the new credit", () => {
    const saved = settings({ ...YES, ...switchTo("gemini", "2027-01-21") });
    expect(answering(saved, "2027-01-20")).toBe("gemini");
    expect(answering(saved, "2027-01-21")).toBe("claude");
    expect(answering(settings({ ...YES, ...switchTo("nobody", "2027-01-21") }), "2027-01-20")).toBe("nobody");
  });

  it("an exchange for a while says nothing once he chose Gemini for good", () => {
    const saved = settings({ ...YES, ai: { who: "gemini", instead: { who: "nobody", until: "2027-01-21", why: "chosen" } } });
    expect(answering(saved, "2026-12-28")).toBe("gemini");
  });
});

describe("the credit is used up", () => {
  it("Gemini answers until the next credit, and the counter shows all of it as used", () => {
    const now = { settings: settings(YES), uses: [used("2026-12-28", 31)], today: "2027-01-12" };
    const change = emptyNow(now);
    expect(change.ai).toEqual({ who: "claude", instead: { who: "gemini", until: "2027-01-21", why: "empty" } });
    expect(change.credit).toEqual({ amount: 100, day: 21, said: { from: "2026-12-21", micros: 69_000_000 } });
  });

  it("two devices that find out at the same time save the same", () => {
    const now = { settings: settings(YES), uses: [used("2026-12-28", 31)], today: "2027-01-12" };
    const first = emptyNow(now);
    expect(emptyNow({ ...now, settings: settings({ ...YES, ...first }) })).toEqual(first);
  });

  it("asks Claude again the next day while the new credit may still be on its way", () => {
    for (const [today, until] of [["2027-01-21", "2027-01-22"], ["2027-01-23", "2027-01-24"], ["2027-01-24", "2027-02-21"]]) {
      const change = emptyNow({ settings: settings(YES), uses: [], today });
      expect(change.ai?.instead?.until).toBe(until);
      // Nothing is known about the new credit yet.
      expect(!!change.credit).toBe(today === "2027-01-24");
    }
  });

  it("is over once he closed the news that Claude is back", () => {
    expect(backNow()).toEqual({ ai: { who: "claude", instead: null } });
  });
});

describe("what his billing page says", () => {
  const uses = [used("2026-12-22", 20)];
  const empty = settings({ ...YES, ...emptyNow({ settings: settings(YES), uses, today: "2026-12-26" }) });
  const right = (saved: typeof empty, said: { used: number; amount: number; day: number }, today = "2026-12-26") =>
    settings({ ...saved, ...setRight({ settings: saved, uses, today }, said) });

  it("another day moves the day Claude comes back", () => {
    const saved = right(empty, { used: 100, amount: 100, day: 1 });
    expect(answering(saved, "2026-12-31")).toBe("gemini");
    expect(answering(saved, "2027-01-01")).toBe("claude");
  });
  it("credit that is left brings Claude back at once", () => {
    expect(answering(right(empty, { used: 60, amount: 100, day: 21 }), "2026-12-26")).toBe("claude");
    expect(answering(right(empty, { used: 100, amount: 200, day: 21 }), "2026-12-26")).toBe("claude");
  });
  it("a pause he chose himself stays, until the right day", () => {
    const paused = settings({ ...YES, ...switchTo("nobody", "2027-01-21") });
    const saved = right(paused, { used: 91, amount: 100, day: 1 });
    expect(answering(saved, "2026-12-31")).toBe("nobody");
    expect(answering(saved, "2027-01-01")).toBe("claude");
  });
  it("asks again tomorrow if the right day was only just now", () => {
    expect(answering(right(empty, { used: 100, amount: 100, day: 25 }), "2026-12-27")).toBe("claude");
  });
  it("leaves alone what is over, and who answers for good", () => {
    expect(right(empty, { used: 5, amount: 100, day: 21 }, "2027-01-22").ai).toEqual(empty.ai);
    expect(setRight({ settings: settings(YES), uses, today: "2026-12-26" }, { used: 5, amount: 100, day: 21 }).ai).toBeUndefined();
  });
});
