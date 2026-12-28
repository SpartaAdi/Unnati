import { describe, expect, it } from "vitest";
import { comesUp, thenAndNow } from "@/lib/coach/comes-up";
import { check, situation } from "./make";

const ZONE = "Asia/Kolkata";
const SUNDAY = "2026-12-20";
const at = (day: string, time = "16:00") => new Date(`${day}T${time}:00+05:30`).toISOString();
const hard = (day: string, fields = {}, about = {}) =>
  check({ local_date: day, created_at: at(day), note: "They cut me off", ...fields }, { pattern: "unheard", ...about });
const three = [hard("2026-12-10"), hard("2026-12-14"), hard("2026-12-18")];
const count = (checks: ReturnType<typeof check>[], situations: ReturnType<typeof situation>[] = []) =>
  comesUp({ checks, situations, timeZone: ZONE }, SUNDAY);

describe("what keeps coming up", () => {
  it("needs three hard moments on three days", () => {
    expect(count([...three.slice(1), hard("2026-12-18")])).toEqual([]);
    expect(count(three)).toMatchObject([{ pattern: "unheard", times: 3, place: null, part: "afternoon", hours: null }]);
  });
  it("counts what he keeps here, and never what is private, good, too old or after that day", () => {
    expect(count([...three.slice(1), hard("2026-12-10", {}, { kept: true })])).toHaveLength(1);
    for (const other of [{ is_private: true }, { side: "good" }, { local_date: "2026-11-20" }, { local_date: "2026-12-21" }])
      expect(count([...three.slice(1), hard("2026-12-10", other)])).toEqual([]);
  });
  it("shows three at most, the most frequent first", () => {
    const more = (["unfair", "tension", "worried", "not_enough"] as const).flatMap((pattern, n) =>
      Array.from({ length: 6 - n }, (_, i) => hard(`2026-12-${String(5 + i).padStart(2, "0")}`, {}, { pattern })),
    );
    expect(count([...three, ...more]).map((d) => [d.pattern, d.times])).toEqual([["unfair", 6], ["tension", 5], ["worried", 4]]);
  });
  it("says where and when only when it is clear", () => {
    const [work, home] = [{ place: "work" }, { place: "home" }];
    expect(count([hard("2026-12-10", {}, work), hard("2026-12-14", {}, work), hard("2026-12-18", {}, home)])[0].place).toBe("work");
    expect(count([hard("2026-12-10", { created_at: at("2026-12-10", "09:00") }), hard("2026-12-14", { created_at: at("2026-12-14", "22:00") }), three[2]])[0].part).toBeNull();
  });
  it("counts the hours, and the times he said it the same day or met it calmly", () => {
    const closed = (entry: { id: string; local_date: string }, day: string, time: string, choice: "say" | "let_go" = "say") =>
      situation({ mood_check_id: entry.id, local_date: entry.local_date, created_at: at(entry.local_date), status: "closed", choice, closed_at: at(day, time) });
    const [a, b, c] = three;
    const calm = hard("2026-12-19", { side: "good" });
    expect(count(three, [closed(a, a.local_date, "18:00"), closed(b, b.local_date, "20:00")])[0].hours).toBeNull();
    const [one] = count([...three, calm], [
      closed(a, a.local_date, "18:00"),
      closed(b, "2026-12-15", "00:30"), // after midnight in his time zone
      closed(c, c.local_date, "17:00", "let_go"),
    ]);
    expect(one).toMatchObject({ hours: 2, entries: [c.id, b.id, a.id], proof: { said: [a.id], calm: [calm.id] } });
  });
});

describe("then and now", () => {
  const one = (day: string, hours: number, choice: "say" | "do" = "say", fields = {}) =>
    situation({ local_date: day, created_at: at(day, "10:00"), status: "closed", choice, closed_at: new Date(Date.parse(at(day, "10:00")) + hours * 3_600_000).toISOString(), ...fields });
  const first = [one("2026-11-21", 14), one("2026-11-23", 20), one("2026-11-25", 2)];
  const last = [one("2026-12-10", 5), one("2026-12-12", 3), one("2026-12-18", 6)];
  it("waits for day 30, and for three on each side", () => {
    expect(thenAndNow([...first, ...last], ZONE, "2026-12-19")).toBeNull();
    expect(thenAndNow([...first, ...last], ZONE, SUNDAY)).toEqual({ hours: [14, 5], same: [[1, 3], [3, 3]] });
    expect(thenAndNow([...first, ...last.slice(1)], ZONE, SUNDAY)).toBeNull();
    expect(thenAndNow([], ZONE, SUNDAY)).toBeNull();
  });
  it("counts only what he chose to say, and nothing private", () => {
    expect(thenAndNow([...first, ...last.slice(1), one("2026-12-19", 1, "do")], ZONE, SUNDAY)).toEqual({ hours: [14, 3], same: null });
    expect(thenAndNow([...first, ...last.slice(1), one("2026-12-19", 1, "say", { is_private: true })], ZONE, SUNDAY)).toBeNull();
  });
});
