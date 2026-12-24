import { describe, expect, it } from "vitest";
import { proofFor, proofLine, proofs } from "@/lib/coach/proof";
import type { RecordOf } from "@/lib/records";
import { check, situation } from "./make";

type Situation = RecordOf<"situations">;
let n = 0;
const did = (came_true: Situation["came_true"], more: Partial<Situation> = {}) => {
  const day = `2026-12-${String(++n).padStart(2, "0")}`;
  return situation({
    mood_check_id: null, local_date: day, closed_at: `${day}T09:00:00Z`, status: "closed", choice: "say", feared: "He will dismiss it", outcome: "He asked for the numbers", came_true, ...more,
  });
};

describe("what counts as proof", () => {
  it("is a fear with an answer, the newest first", () => {
    const [old, late] = [did("no"), did("yes")];
    const no = [did(null), did("no", { feared: null }), did("no", { is_private: true }), did("no", { feared: "  " })];
    expect(proofs([old, ...no, late], [])).toEqual([late, old]);
  });
  it("is never one whose entry is gone", () => {
    expect(proofs([did("no", { mood_check_id: "gone" })], [])).toEqual([]);
  });
  it("is never one from an entry that became private", () => {
    const [mine, hidden] = [check({ id: "a", is_private: false }), check({ id: "b", is_private: true })];
    const [a, b, meeting] = [did("no", { mood_check_id: "a" }), did("no", { mood_check_id: "b" }), did("no", { mood_check_id: null })];
    expect(proofs([a, b, meeting], [mine, hidden])).toEqual([meeting, a]);
  });
});

describe("the one he sees when he hesitates", () => {
  const heard = check({ id: "h", is_private: false }, { pattern: "unheard" });
  it("is one that went differently, from the same pattern first", () => {
    const [same, other, worst] = [did("partly", { mood_check_id: "h" }), did("no"), did("yes", { mood_check_id: "h" })];
    const all = proofs([same, other, worst], [heard]);
    expect(proofFor(all, [heard], "unheard")).toBe(same);
    expect(proofFor(all, [heard], "unfair")).toBe(other);
    expect(proofFor(all, [heard])).toBe(other);
  });
  it("is one he handled, when all of them went as feared", () => {
    const [first, last] = [did("yes"), did("yes")];
    expect(proofFor(proofs([first, last], []), [])).toBe(last);
  });
  it("is none without words about what happened", () => {
    expect(proofFor(proofs([did("no", { outcome: null })], []), [])).toBeUndefined();
  });
});

describe("the count", () => {
  const line = (...answers: Situation["came_true"][]) => proofLine(answers.map((a) => did(a)));
  it("is the whole truth, in one line", () => {
    expect(line("no")).toBe("Did it anyway once. It didn't go as feared.");
    expect(line("yes")).toBe("Did it anyway once. It went as feared.");
    expect(line("partly")).toBe("Did it anyway once. It went partly as feared.");
    expect(line("no", "no")).toBe("Did it anyway 2 times. It never went as feared.");
    expect(line("no", "no", "yes")).toBe("Did it anyway 3 times. It went as feared once.");
    expect(line("yes", "yes", "partly", "no")).toBe("Did it anyway 4 times. It went as feared 2 times, partly once.");
    expect(line("no", "partly", "partly")).toBe("Did it anyway 3 times. It went partly as feared 2 times.");
  });
});
