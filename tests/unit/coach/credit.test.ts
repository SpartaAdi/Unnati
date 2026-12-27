import { describe, expect, it } from "vitest";
import { creditNow, paceLine, saidUsed, sumLine, usedLine, weekLine, weekUse } from "@/lib/coach/credit";
import { lastMonthly, nextMonthly } from "@/lib/day";
import { settings, used } from "./make";

describe("the month of the credit", () => {
  it("runs from one renewal to the next, also over New Year", () => {
    expect([lastMonthly("2026-12-28", 21), nextMonthly("2026-12-28", 21)]).toEqual(["2026-12-21", "2027-01-21"]);
    expect([lastMonthly("2027-01-20", 21), nextMonthly("2027-01-20", 21)]).toEqual(["2026-12-21", "2027-01-21"]);
    expect([lastMonthly("2027-01-21", 21), nextMonthly("2027-01-21", 21)]).toEqual(["2027-01-21", "2027-02-21"]);
  });

  it("ends a short month on its last day", () => {
    expect([lastMonthly("2027-02-27", 31), nextMonthly("2027-02-27", 31)]).toEqual(["2027-01-31", "2027-02-28"]);
    expect([lastMonthly("2027-02-28", 31), nextMonthly("2027-02-28", 31)]).toEqual(["2027-02-28", "2027-03-31"]);
    expect([lastMonthly("2028-02-29", 30), nextMonthly("2028-02-29", 30)]).toEqual(["2028-02-29", "2028-03-30"]);
    expect([lastMonthly("2027-04-30", 31), nextMonthly("2027-04-30", 31)]).toEqual(["2027-04-30", "2027-05-31"]);
  });
});

describe("what is used", () => {
  const uses = [used("2026-12-20", 50), used("2026-12-21", 1), used("2026-12-28", 30), used("2026-12-28", 9, "gemini"), used("2027-01-21", 4)];

  it("counts Claude, from one renewal to the next", () => {
    expect(creditNow({ settings: undefined, uses, today: "2026-12-28" })).toMatchObject({
      amount: 100, used: 31, share: 0.31, from: "2026-12-21", next: "2027-01-21",
    });
    expect(creditNow({ settings: undefined, uses, today: "2027-01-21" })).toMatchObject({ used: 4, from: "2027-01-21" });
  });

  it("takes his billing page over its own count, and goes on from there", () => {
    const right = saidUsed({ settings: undefined, uses, today: "2026-12-28" }, { used: 36.5, amount: 100, day: 21 });
    const saved = settings(right);
    expect(creditNow({ settings: saved, uses, today: "2026-12-28" }).used).toBeCloseTo(36.5);
    expect(creditNow({ settings: saved, uses: [...uses, used("2026-12-29", 2)], today: "2026-12-29" }).used).toBeCloseTo(38.5);
    // The next month starts at nothing.
    expect(creditNow({ settings: saved, uses, today: "2027-01-21" }).used).toBe(4);
  });

  it("another renewal day or amount counts from the new start", () => {
    const right = saidUsed({ settings: undefined, uses, today: "2026-12-28" }, { used: 40, amount: 50, day: 1 });
    expect(creditNow({ settings: settings(right), uses, today: "2026-12-28" })).toMatchObject({
      amount: 50, used: 40, share: 0.8, from: "2026-12-01", next: "2027-01-01",
    });
  });

  it("never shows less than nothing or more than there is", () => {
    const less = settings(saidUsed({ settings: undefined, uses, today: "2026-12-28" }, { used: 0, amount: 100, day: 21 }));
    expect(creditNow({ settings: less, uses: [], today: "2026-12-28" }).used).toBe(0);
    expect(creditNow({ settings: undefined, uses: [used("2026-12-28", 120)], today: "2026-12-28" })).toMatchObject({ used: 100, share: 1 });
  });
});

describe("the pace", () => {
  it("counts from the first day with an answer, and says when it runs out", () => {
    // 10 dollars a day for 3 days: 70 left are 7 more days.
    const uses = [used("2026-12-28", 10), used("2026-12-29", 10), used("2026-12-30", 10)];
    expect(creditNow({ settings: undefined, uses, today: "2026-12-30" }).lasts).toBe("2027-01-06");
  });
  it("spreads what his billing page adds over the whole month so far", () => {
    // 40 dollars in the 20 days before the app counted anything: 2 a day, so 60 more last until the 21st.
    const start = { settings: undefined, uses: [used("2027-01-10", 0.1)], today: "2027-01-10" };
    const saved = settings(saidUsed(start, { used: 40, amount: 100, day: 21 }));
    expect(creditNow({ ...start, settings: saved }).lasts).toBeNull();
    expect(creditNow({ settings: saved, uses: [], today: "2027-01-10" }).lasts).toBeNull();
    // What the app counts itself still goes by its own days: 10 a day, with 30 left.
    const uses = [used("2027-01-10", 10), used("2027-01-11", 10), used("2027-01-12", 10)];
    const now = { settings: undefined, uses, today: "2027-01-12" };
    expect(creditNow({ ...now, settings: settings(saidUsed(now, { used: 70, amount: 100, day: 21 })) }).lasts).toBe("2027-01-14");
    // Less than the app counted: then its days are right, and its sum is not.
    expect(creditNow({ ...now, settings: settings(saidUsed(now, { used: 3, amount: 100, day: 21 })) }).lasts).toBeNull();
  });
  it("says nothing when it lasts until the next credit, or when nothing is used", () => {
    expect(creditNow({ settings: undefined, uses: [used("2026-12-28", 1)], today: "2026-12-30" }).lasts).toBeNull();
    expect(creditNow({ settings: undefined, uses: [], today: "2026-12-30" }).lasts).toBeNull();
  });
  it("adds up one week, Monday to Sunday", () => {
    const uses = [used("2026-12-20", 1), used("2026-12-21", 2), used("2026-12-27", 4), used("2026-12-28", 8)];
    expect(weekUse(uses, "2026-12-27")).toBe(6);
  });
});

describe("what he reads about it", () => {
  const at = (dollars: number) => creditNow({ settings: undefined, uses: dollars ? [used("2026-12-28", dollars)] : [], today: "2026-12-30" });
  it("is the sum, in whole dollars, and when there is new credit", () => {
    expect(usedLine(at(31.4))).toBe("About $31 of $100 used. New credit on 21 January.");
    expect(usedLine(at(0.4))).toBe("Less than $1 of $100 used. New credit on 21 January.");
    expect(usedLine(at(0))).toBe("Nothing of $100 used yet. New credit on 21 January.");
  });
  it("is what this week cost, next to the whole month", () => {
    expect(sumLine(at(31), 7.2)).toBe("About $7 this week, $31 of $100 since 21 December.");
    expect(sumLine(at(0.9), 0.4)).toBe("Less than $1 this week, less than $1 of $100 since 21 December.");
  });
  it("is the week in one line: no pace once all is used, and no month that began after it", () => {
    const week = (uses: ReturnType<typeof used>[], today: string) => weekLine({ settings: undefined, uses, today }, "2027-01-17");
    expect(week([used("2027-01-13", 7)], "2027-01-18")).toBe("About $7 this week, $7 of $100 since 21 December. At this pace it lasts until the new credit on 21 January.");
    expect(week([used("2027-01-13", 100)], "2027-01-18")).toBe("About $100 this week, $100 of $100 since 21 December.");
    expect(week([used("2027-01-13", 7), used("2027-01-21", 1)], "2027-01-21")).toBe("About $7 in the week to 17 January.");
  });
  it("is whether it lasts", () => {
    expect(paceLine(at(3))).toBe("At this pace it lasts until the new credit on 21 January.");
    expect(paceLine(at(60))).toBe("At this pace it is used up around 1 January.");
  });
});
