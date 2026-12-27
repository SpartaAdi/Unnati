import { describe, expect, it } from "vitest";
import { digest } from "@/lib/coach/digest";
import { drivers } from "@/lib/coach/drives";
import { type Material, weekAsk } from "@/lib/coach/material";
import { daySummary, mostly, topPatterns } from "@/lib/coach/tally";
import { lastDays, metCalmly, moves, weeks } from "@/lib/coach/timeline";
import { addDays } from "@/lib/day";
import { hardTimes } from "@/lib/progress";
import { check } from "./make";

const DAY = "2026-12-21";
const ZONE = "Asia/Kolkata";
const hard = (local_date = DAY, pattern: "unheard" | "off_plan" = "unheard") => check({ local_date, note: "He cut me off" }, { pattern });
/** What he wrote to feel better about it, and it was still tough. */
const after = (local_date = DAY) => check({ local_date, source: "activity", note: "He cut me off and I still feel it" }, { pattern: "unheard" });
const good = (local_date = DAY) => check({ local_date, source: "activity", side: "good", note: "Lighter now" }, { pattern: "unheard" });

describe("a hard moment he wrote about once more stays one", () => {
  it("in the evening", () => {
    expect(daySummary([hard(), after()])).toBe("1 tough.");
    expect(daySummary([hard(), good()])).toBe("1 tough.");
    // Begun on one evening, about what was hard the day before.
    expect(daySummary([after()])).toBe("");
  });
  it("in what keeps coming up", () => {
    expect(topPatterns([hard(), after(), good()], DAY)).toMatchObject([{ pattern: "unheard", count: 1, handled: 0 }]);
    const two = [hard(DAY, "off_plan"), hard(DAY, "off_plan"), hard(), after(), after()];
    expect(mostly(two, null, DAY)).toBe("off_plan");
  });
  it("over time", () => {
    const checks = [hard(), after(), after(), good()];
    expect(lastDays(checks, DAY, 1)).toMatchObject([{ good: 0, tough: 1 }]);
    expect(weeks(checks, [], DAY)).toMatchObject([{ good: 0, tough: 1 }]);
    expect(metCalmly(checks, DAY)).toBeNull();
    expect(moves([hard(addDays(DAY, -8)), ...checks], DAY)).toEqual([]);
  });
  it("in the hours that are hard", () => {
    const days = [0, 1, 2, 3].map((n) => addDays(DAY, -n));
    expect(hardTimes(days.flatMap((d) => [hard(d), after(d)]), DAY, ZONE)).toBeNull();
    expect(hardTimes([...days, addDays(DAY, -4)].flatMap((d) => [hard(d), after(d)]), DAY, ZONE)).toMatchObject({ tough: 5 });
  });
  it("in what Gemini is told", () => {
    const found = digest({ checks: [hard(), after(), good()], situations: [], sprint: null, date: DAY });
    expect(found).toMatchObject({ good: 0, tough: 1, today: { good: 0, tough: 1 }, lately: { good: 0, tough: 1, came_up: [{ pattern: "unheard", times: 1 }] } });
    expect(found.came_up).toMatchObject([{ times: 1, handled: 0 }]);
  });
  it("in what drives him, and in what the AI may explain", () => {
    const checks = [hard(), hard(addDays(DAY, -1)), after(addDays(DAY, -2)), good()];
    expect(drivers({ checks, situations: [], timeZone: ZONE }, DAY)).toEqual([]);
    const three = [...checks, hard(addDays(DAY, -3))];
    expect(drivers({ checks: three, situations: [], timeZone: ZONE }, DAY)).toMatchObject([{ times: 3, proof: { calm: [] } }]);
    const all = { checks: three, situations: [], sprint: null, cards: [], profiles: [], activities: [], talk: [], facts: [], about: null, reads: true, timeZone: ZONE } as Material;
    const asked = weekAsk(all, DAY)!.ask;
    expect(asked.explain).toEqual(["unheard"]);
    // He wrote it, so it is read. It is only not one more of them.
    expect(asked.lines).toHaveLength(5);
    expect(asked.lines.filter((l) => l.about === "unheard")).toHaveLength(3);
  });
});
