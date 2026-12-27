import { describe, expect, it } from "vitest";
import { closeNotice, noticeNow } from "@/lib/coach/notices";
import { choose, emptyNow, setRight, switchTo } from "@/lib/coach/who";
import { settings, used } from "./make";

type Now = Parameters<typeof noticeNow>[0];
const see = (now: Partial<Now>) => noticeNow({ settings: undefined, uses: [], today: "2026-12-30", ...now });
/** What he sees after he closed what is there. */
const close = (now: Now) => {
  const seen = noticeNow(now)!;
  return { ...now, settings: settings({ ...now.settings, ...closeNotice(seen, now.settings) }) };
};

describe("the notice on Today", () => {
  it("is not there while there is nothing to say", () => {
    expect(see({})).toBeNull();
    expect(see({ uses: [used("2026-12-28", 89.9)] })).toBeNull();
  });

  it("comes at 90%, once, and again at 95%", () => {
    const at90 = { settings: undefined, uses: [used("2026-12-28", 90)], today: "2026-12-30" };
    expect(noticeNow(at90)).toMatchObject({ kind: "near" });
    const closed = close(at90);
    expect(noticeNow(closed)).toBeNull();
    const at95 = { ...closed, uses: [used("2026-12-28", 95)] };
    expect(noticeNow(at95)).toMatchObject({ kind: "near" });
    expect(noticeNow(close(at95))).toBeNull();
  });

  it("comes again in the next month of the credit", () => {
    const closed = close({ settings: undefined, uses: [used("2026-12-28", 90)], today: "2026-12-30" });
    expect(noticeNow({ ...closed, uses: [used("2027-02-02", 91)], today: "2027-02-03" })).toMatchObject({ kind: "near" });
  });

  it("is quiet about the credit once he has switched or paused", () => {
    for (const who of ["gemini", "nobody"] as const)
      expect(see({ settings: settings(switchTo(who, "2027-01-21")), uses: [used("2026-12-28", 92)] })).toBeNull();
  });

  it("comes on Sunday, stays through the week, and goes when he closes it", () => {
    const uses = [used("2026-12-28", 3), used("2027-01-02", 4)];
    expect(see({ uses, today: "2027-01-02" })).toBeNull();
    const sunday = { settings: undefined, uses, today: "2027-01-03" };
    expect(noticeNow(sunday)).toMatchObject({ kind: "week", sunday: "2027-01-03" });
    expect(noticeNow({ ...sunday, today: "2027-01-09" })).toMatchObject({ kind: "week", sunday: "2027-01-03" });
    expect(noticeNow({ ...close(sunday), today: "2027-01-09" })).toBeNull();
  });

  it("does not come for a week without an answer from Claude", () => {
    expect(see({ uses: [used("2026-12-22", 3)], today: "2027-01-03" })).toBeNull();
  });

  it("is one card on a Sunday with 90%, and closing it closes both", () => {
    const now = { settings: undefined, uses: [used("2026-12-28", 91)], today: "2027-01-03" };
    expect(noticeNow(now)).toMatchObject({ kind: "near", sunday: "2027-01-03" });
    expect(noticeNow(close(now))).toBeNull();
  });

  it("says that the credit is used up, before anything else, and once", () => {
    const uses = [used("2026-12-28", 60)];
    const now = { settings: settings(emptyNow({ settings: undefined, uses, today: "2027-01-03" })), uses, today: "2027-01-03" };
    expect(noticeNow(now)).toMatchObject({ kind: "empty", until: "2027-01-21" });
    const closed = close(now);
    // The week is still to be said. After that, nothing.
    expect(noticeNow(closed)).toMatchObject({ kind: "week" });
    expect(noticeNow(close(closed))).toBeNull();
    // Refused once more on another day of the same month: he knows.
    expect(noticeNow({ ...close(closed), settings: settings({ ...close(closed).settings, ...emptyNow({ settings: undefined, uses, today: "2027-01-05" }) }) })).toBeNull();
  });

  it("says that Claude is back, until he closes it", () => {
    const now = { settings: settings(switchTo("gemini", "2027-01-21")), uses: [], today: "2027-01-23" };
    expect(noticeNow({ ...now, today: "2027-01-20" })).toBeNull();
    expect(noticeNow(now)).toMatchObject({ kind: "back" });
    expect(noticeNow(close(now))).toBeNull();
  });

  it("does not say so while the new credit may still be on its way", () => {
    // Refused on the first day of the new month, so Claude is only asked again the next day.
    const late = settings(emptyNow({ settings: undefined, uses: [], today: "2027-01-21" }));
    expect(noticeNow({ settings: late, uses: [], today: "2027-01-21" })).toMatchObject({ kind: "empty", until: "2027-01-22" });
    expect(noticeNow({ settings: late, uses: [], today: "2027-01-22" })).toBeNull();
  });

  it("says so again when the new credit did not come after all", () => {
    const refused = (now: Now, today: string): Now => ({ ...now, today, settings: settings({ ...now.settings, ...emptyNow({ settings: now.settings as never, uses: [], today }) }) });
    let now = refused({ settings: undefined, uses: [], today: "2027-01-21" }, "2027-01-21");
    expect(noticeNow(now)).toMatchObject({ kind: "empty", until: "2027-01-22" });
    // Once is enough for the days it may be late.
    now = refused(close(now), "2027-01-22");
    expect(noticeNow(now)).toBeNull();
    now = refused(now, "2027-01-24");
    expect(noticeNow(now)).toMatchObject({ kind: "empty", until: "2027-02-21" });
    expect(noticeNow(close(now))).toBeNull();
  });

  it("does not say that Claude is back when it had answered all month", () => {
    // One day late in January, and fine since.
    const late = settings(emptyNow({ settings: undefined, uses: [], today: "2027-01-21" }));
    for (const today of ["2027-01-22", "2027-01-26", "2027-02-21"]) expect(noticeNow({ settings: late, uses: [], today })).toBeNull();
  });

  it("tells him again after he set the counter right, or chose Claude once more", () => {
    const uses = [used("2026-12-28", 96)];
    const now = { settings: undefined, uses, today: "2026-12-30" };
    const near = close(now);
    const lower = { ...near, settings: settings({ ...near.settings, ...setRight({ ...near }, { used: 50, amount: 100, day: 21 }) }) };
    expect(noticeNow(lower)).toBeNull();
    expect(noticeNow({ ...lower, uses: [...uses, used("2027-01-02", 41)], today: "2027-01-02" })).toMatchObject({ kind: "near" });
    // A small correction upwards is no news.
    expect(noticeNow({ ...near, settings: settings({ ...near.settings, ...setRight({ ...near }, { used: 97, amount: 100, day: 21 }) }) })).toBeNull();

    const refused = (from: Now) => ({ ...from, settings: settings({ ...from.settings, ...emptyNow({ settings: from.settings as never, uses, today: from.today }) }) });
    const empty = close(refused(now));
    expect(noticeNow(refused(empty))).toBeNull();
    const again = { ...empty, settings: settings({ ...empty.settings, ...choose("claude", empty.settings, "2026-12-30T06:00:00Z") }) };
    expect(noticeNow(refused(again))).toMatchObject({ kind: "empty" });
  });

  it("says nothing once he chose Gemini or Nobody himself", () => {
    const uses = [used("2026-12-28", 96)];
    expect(see({ settings: settings({ ai: { who: "gemini" } }), uses, today: "2027-01-03" })).toBeNull();
    expect(see({ settings: settings({ gemini_since: null, gemini_answered_at: "2026-12-28T00:00:00Z" }), uses, today: "2027-01-03" })).toBeNull();
  });

  it("keeps no endless list of what he closed", () => {
    const closed = Array.from({ length: 20 }, (_, i) => `week:2026-0${1 + (i % 9)}-0${1 + (i % 7)}`);
    const { closed: after } = closeNotice(see({ uses: [used("2026-12-28", 90)] })!, settings({ closed }));
    expect(after).toHaveLength(20);
    expect(after?.at(-1)).toBe("90:2026-12-21");
  });
});
