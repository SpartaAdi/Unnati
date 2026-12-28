import { expect, it } from "vitest";
import { DEFAULT_TIMES } from "@/lib/reminders/slots";
import { todayPlan } from "@/lib/today-plan";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const plan = (time: string, { card = null, checks = [], evening = false }: Partial<{ card: "new" | "done" | null; checks: string[]; evening: boolean }> = {}) =>
  todayPlan({
    now: at(time),
    timeZone: "Asia/Kolkata",
    times: DEFAULT_TIMES,
    hasCard: card !== null,
    cardDone: card === "done",
    checks: checks.map((c) => at(c).toISOString()),
    eveningDone: evening,
  });

it("asks nothing before 10", () => {
  expect(plan("08:00")).toEqual({ open: null, next: "10 am" });
});
it("offers the morning card as soon as he is up, until it is read", () => {
  expect(plan("07:10", { card: "new" }).open).toBe("morning");
  expect(plan("10:05", { card: "new" }).open).toBe("morning");
  expect(plan("10:05", { card: "done" }).open).toBe("check");
  // Unread by noon: the day has moved on.
  expect(plan("12:00", { card: "new" }).open).toBe("check");
});
it("is quiet after a check-in, until the next time", () => {
  expect(plan("12:00", { checks: ["10:10"] })).toEqual({ open: null, next: "2 pm" });
  expect(plan("14:01", { checks: ["10:10"] }).open).toBe("check");
  expect(plan("14:10", { checks: ["12:30"] })).toEqual({ open: null, next: "6 pm" }); // just before counts
  expect(plan("14:10", { checks: ["12:29"] }).open).toBe("check");
});
it("knows nothing of a check-in he removed", () => {
  const two = (time: string, checks: string[] = []) =>
    todayPlan({
      now: at(time),
      timeZone: "Asia/Kolkata",
      times: [600, null, 1080, 1260],
      hasCard: false,
      cardDone: false,
      checks: checks.map((c) => at(c).toISOString()),
      eveningDone: false,
    });
  expect(two("09:00")).toEqual({ open: null, next: "10 am" });
  expect(two("14:30", ["10:05"])).toEqual({ open: null, next: "6 pm" });
  expect(two("14:30")).toEqual({ open: "check", next: "6 pm" }); // the one at 10 is still open
  expect(two("18:01", ["10:05"])).toEqual({ open: "check", next: "9 pm" });
  const none = (time: string) =>
    todayPlan({ now: at(time), timeZone: "Asia/Kolkata", times: [null, null, null, 1260], hasCard: false, cardDone: false, checks: [], eveningDone: false });
  expect([none("15:00"), none("21:00")]).toEqual([
    { open: null, next: "9 pm" },
    { open: "evening", next: null },
  ]);
});
it("follows the times he chose", () => {
  const mine = (time: string) =>
    todayPlan({
      now: at(time),
      timeZone: "Asia/Kolkata",
      times: [540, 870, 1080, 1320],
      hasCard: false,
      cardDone: false,
      checks: [at("09:10").toISOString()],
      eveningDone: false,
    });
  expect(mine("08:59")).toEqual({ open: null, next: "9 am" });
  expect(mine("14:29")).toEqual({ open: null, next: "2:30 pm" });
  expect(mine("14:30")).toEqual({ open: "check", next: "6 pm" });
  expect(mine("21:30").open).toBe("check");
  expect(mine("22:00").open).toBe("evening");
});
it("never lists the ones he missed", () => {
  expect(plan("18:30").open).toBe("check");
  expect(plan("21:00").open).toBe("evening");
});
it("keeps the evening open until 4 am", () => {
  expect(todayPlan({ now: at("00:30", "2026-12-22"), timeZone: "Asia/Kolkata", times: DEFAULT_TIMES, hasCard: true, cardDone: false, checks: [], eveningDone: false }).open).toBe("evening");
  expect(plan("21:30", { evening: true })).toEqual({ open: null, next: null });
});
