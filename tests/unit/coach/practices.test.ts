import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FITS, practiceFor } from "@/lib/coach/practices";
import { ownPlan } from "@/lib/coach/sprint";
import { clearSetup, readSetup, type SetupProgress, tidySetup, writeSetup } from "@/lib/store/setup";
import { draftNames, writeDraft } from "@/lib/store/drafts";
import type { RecordOf } from "@/lib/records";
import { memoryStorage } from "../memory-storage";

const TODAY = "2026-12-21";
type Card = Pick<RecordOf<"daily_cards">, "local_date" | "practice" | "practice_done">;
const done = (local_date: string, practice: Card["practice"], practice_done: boolean | null = true): Card => ({ local_date, practice, practice_done });

describe("the practice for a day", () => {
  it("is two slow breaths while nothing keeps coming up", () => expect(practiceFor(null, [], TODAY)).toBe("breaths"));
  it("is one that fits, and the one done least in two weeks", () => {
    const [first, second, third] = FITS.unfair;
    expect(practiceFor("unfair", [], TODAY)).toBe(first);
    expect(practiceFor("unfair", [done("2026-12-20", first)], TODAY)).toBe(second);
    expect(practiceFor("unfair", [done("2026-12-20", first), done("2026-12-19", second)], TODAY)).toBe(third);
    // Long ago, not done, or today itself: none of these count.
    expect(practiceFor("unfair", [done("2026-12-06", first), done("2026-12-20", first, false), done(TODAY, first)], TODAY)).toBe(first);
  });
});

it("makes a plan without Gemini, from what he picked", () => {
  const plan = ownPlan({ scores: { health: 8, relationships: 6, career: 4, money: 9 }, patterns: ["unheard", "replaying"], cards: [], today: TODAY });
  expect(plan).toMatchObject({ pillar: "career", result: "I stay calm and speak up in every meeting.", practice: FITS.unheard[0] });
  expect(plan.plans).toHaveLength(2);
  expect(plan.plans[0]).toEqual({
    pattern: "unheard",
    how: "If someone cuts me off or won't agree, I pause, and say: let me finish this point.",
    belief: "If they don't agree, I failed.",
    instead: "My job is to be clear. They can decide.",
    activity: "prepare",
    todo: null,
  });
  expect(plan.focus).toBe(plan.plans[0].how);
});

describe("a setup left halfway", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());
  const scores = { health: 5, relationships: 5, career: 5, money: 5 };
  const half: SetupProgress = { page: "patterns", scores, began: scores, patterns: ["unheard"], plan: null };
  it("waits until the day ends, and then nothing of it is left", () => {
    writeSetup(TODAY, half);
    writeDraft("setup:focus", { text: "Half a", from: "" });
    writeDraft("entry", { text: "Something else", from: "" });
    tidySetup(TODAY);
    expect(readSetup(TODAY)).toEqual(half);
    expect(readSetup("2026-12-22")).toBeNull();
    tidySetup("2026-12-22");
    expect(readSetup(TODAY)).toBeNull();
    expect(draftNames()).toEqual(["entry"]);
  });
  it("from before the talk came begins again", () => {
    localStorage.setItem("unnati:setup", JSON.stringify({ day: TODAY, page: 2, scores, questions: ["Why?"], answers: ["Because"], patterns: null, plan: null }));
    expect(readSetup(TODAY)).toBeNull();
  });
  it("is gone at once when it is done", () => {
    writeSetup(TODAY, half);
    clearSetup();
    expect(readSetup(TODAY)).toBeNull();
  });
});
