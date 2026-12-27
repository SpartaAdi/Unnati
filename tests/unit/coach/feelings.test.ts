import { describe, expect, it } from "vitest";
import { feelings, named } from "@/lib/coach/feelings";
import { FEELINGS } from "@/lib/coach/playbook";
import { check } from "./make";

const felt = (emotion: string, day = 20, more: Parameters<typeof check>[0] = {}) => check({ emotion, local_date: `2026-12-${day}`, ...more });

describe("the feelings he can pick", () => {
  it("are the app's ten until he has used any", () => {
    expect(feelings("tough", [])).toEqual(FEELINGS.tough);
    expect(feelings("good", [])).toEqual(FEELINGS.good);
  });

  it("have the four he uses most in front, and lose none", () => {
    const used = ["Low", "Low", "Low", "Restless", "Restless", "Left out", "Left out", "Drained", "Drained", "Defensive"];
    const list = feelings("tough", used.map((f) => felt(f)));
    expect(list.slice(0, 4).sort()).toEqual(["Drained", "Left out", "Low", "Restless"]);
    expect(list[0]).toBe("Low");
    expect([...list].sort()).toEqual([...FEELINGS.tough, "Left out"].sort());
  });

  it("have the newer one first when two are used as often", () => {
    expect(feelings("tough", [felt("Low", 21), felt("Drained", 20)]).slice(0, 2)).toEqual(["Low", "Drained"]);
  });

  it("keep good and tough apart", () => {
    const checks = [felt("Proud", 20, { side: "good" }), felt("Left out")];
    expect(feelings("good", checks)).toContain("Proud");
    expect(feelings("good", checks)).not.toContain("Left out");
    expect(feelings("tough", checks)).not.toContain("Proud");
  });

  it("hold the ten of his own he used last, so the page stays short", () => {
    const checks = Array.from({ length: 14 }, (_, i) => felt(`Mine ${i}`, i + 10));
    const list = feelings("tough", checks);
    expect(list).toHaveLength(20);
    expect(list).toContain("Mine 13");
    expect(list).toContain("Mine 4");
    expect(list).not.toContain("Mine 3");
  });

  it("have one place for one word, however he spelled it on another device", () => {
    const list = feelings("tough", [felt("Left out", 21), felt("left Out", 20), felt("frustrated", 20)]);
    expect(list.filter((f) => f.toLowerCase() === "left out")).toEqual(["Left out"]);
    expect(list.filter((f) => f.toLowerCase() === "frustrated")).toEqual(["Frustrated"]);
  });

  it("take nothing from a private entry, nor from what he wrote to feel better", () => {
    const list = feelings("tough", [felt("Hidden", 20, { is_private: true }), felt("Still sore", 20, { source: "activity" })]);
    expect(list).toEqual(FEELINGS.tough);
  });
});

describe("a feeling he names himself", () => {
  const checks = [felt("Left out")];
  it("is one of the app's when it is the same word", () => {
    expect(named(" calm. ", "good", [])).toBe("Calm");
    expect(named("OVERTHINKING", "tough", [])).toBe("Overthinking");
  });
  it("is the one he has already", () => {
    expect(named("left out", "tough", checks)).toBe("Left out");
  });
  it("loses what dictation adds", () => {
    expect(named("Jealous.\n", "tough", [])).toBe("Jealous");
    expect(named("taken  for\ngranted!", "tough", [])).toBe("Taken for granted");
    expect(named("बेचैन।", "tough", [])).toBe("बेचैन");
  });
  it("is nothing without a word", () => {
    expect(named(" ... ", "tough", [])).toBe("");
  });
});
