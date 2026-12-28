import { describe, expect, it } from "vitest";
import { openRound, rounds, STATEMENTS, TRAIT_KEYS, traitsDue, traitScores } from "@/lib/coach/traits";
import type { RecordOf } from "@/lib/records";

const row = (id: string, date: string, answers: (number | null)[] | null) =>
  ({ id, local_date: date, created_at: `${date}T06:00:00Z`, answers }) as RecordOf<"traits">;
const all = (n: number) => Array(20).fill(n) as number[];

describe("the twenty statements", () => {
  it("are four for each side, two or more of them the other way round", () => {
    expect(STATEMENTS).toHaveLength(20);
    for (const trait of TRAIT_KEYS) expect(STATEMENTS.filter((s) => s.trait === trait)).toHaveLength(4);
    expect(STATEMENTS.every((s) => /^I .+\.$/.test(s.text))).toBe(true);
    // From the published key: mood swings and getting upset speak against calm.
    expect(STATEMENTS.filter((s) => s.trait === "calm").map((s) => [s.text, s.counts])).toEqual([
      ["I have frequent mood swings.", -1],
      ["I am relaxed most of the time.", 1],
      ["I get upset easily.", -1],
      ["I seldom feel blue.", 1],
    ]);
  });
  it("give 1 to 5, and the middle when he always says the same", () => {
    const most = STATEMENTS.map((s) => (s.counts === 1 ? 5 : 1));
    expect(Object.values(traitScores(most)!)).toEqual([5, 5, 5, 5, 5]);
    expect(Object.values(traitScores(most.map((n) => 6 - n))!)).toEqual([1, 1, 1, 1, 1]);
    // Three of the four about curiosity are the other way round.
    expect(traitScores(all(5))).toMatchObject({ outgoing: 3, warm: 3, disciplined: 3, calm: 3, curious: 2 });
    expect(traitScores([...all(3).slice(1), null] as never)).toBeNull();
    expect(traitScores(null)).toBeNull();
  });
});

describe("then and now", () => {
  const rows = [row("b", "2027-01-28", all(4)), row("a", "2026-12-28", all(3)), row("c", "2027-01-29", [3, null])];
  it("only full rounds count, the oldest first", () => {
    expect(rounds(rows).map((r) => r.date)).toEqual(["2026-12-28", "2027-01-28"]);
  });
  it("a half one goes on, unless it is a month old or a full one came after it", () => {
    expect(openRound(rows, "2027-01-30")?.id).toBe("c");
    expect(openRound(rows, "2027-03-01")).toBeNull();
    expect(openRound([row("c", "2026-12-20", [3]), rows[1]], "2026-12-29")).toBeNull();
  });
  it("comes again after 30 days", () => {
    expect(traitsDue([], "2026-12-28")).toBe(true);
    expect(traitsDue([rows[1]], "2027-01-26")).toBe(false);
    expect(traitsDue([rows[1]], "2027-01-27")).toBe(true);
  });
});
