import { describe, expect, it } from "vitest";
import { ABILITIES } from "@/lib/coach/abilities";
import { backFaster, JUST_BEGIN, stopped, taskFor, taskSaid } from "@/lib/coach/task";
import type { RecordOf } from "@/lib/records";

type Card = RecordOf<"daily_cards">;
const card = (date: string, more: Partial<Card> = {}) => ({ id: date, local_date: date, ...more }) as Card;
const did = (...days: string[]) => days.map((d) => card(d, { task_done: "full" }));
const sprint = { feeling_shifts: [{ from: "calm", to: "", how: "" }, { from: "body", to: "", how: "" }] };
const date = "2026-12-28";

describe("the one task of a day", () => {
  it("is his own first, then the AI's, then one of the app's", () => {
    const coach = { focus: "Call the school before noon.", small: "Look up the number." };
    expect(taskFor({ saved: card(date, { focus: "My own" }), coach, sprint, pattern: null, date })).toEqual({ full: "My own", small: JUST_BEGIN });
    expect(taskFor({ saved: card(date, { focus: coach.focus }), coach, sprint, pattern: null, date })).toEqual({ full: coach.focus, small: coach.small });
    expect(taskFor({ saved: undefined, coach, sprint, pattern: null, date })).toEqual({ full: coach.focus, small: coach.small });
    // Advice from before 28 December has no small version.
    expect(taskFor({ saved: undefined, coach: { focus: "Old" }, sprint, pattern: null, date }).small).toBe(JUST_BEGIN);
  });
  it("the app's own turns through the two abilities in focus and their tasks, and stands still all day", () => {
    const own = (day: string) => taskFor({ saved: undefined, coach: null, sprint, pattern: null, date: day });
    const days = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"].map(own);
    expect(new Set(days.map((t) => t.full)).size).toBe(6);
    const theirs = [...ABILITIES.calm.tasks, ...ABILITIES.body.tasks].map(([full]) => full);
    expect(days.map((t) => t.full).sort()).toEqual([...theirs].sort());
    expect(own(date)).toEqual(own(date));
  });
  it("keeps the small version that came with the first task of his plan", () => {
    const plan = { ...sprint, daily_actions: ["Walk after lunch", "Walk to the corner"] };
    const task = (focus: string) => taskFor({ saved: card(date, { focus }), coach: null, sprint: plan, pattern: null, date });
    expect(task("Walk after lunch")).toEqual({ full: "Walk after lunch", small: "Walk to the corner" });
    expect(task("Walk before lunch").small).toBe(JUST_BEGIN);
  });
  it("without a plan it goes by what comes up most, and on the first day by speaking up", () => {
    const [full] = [taskFor({ saved: undefined, coach: null, sprint: null, pattern: "too_much", date }).full];
    expect(ABILITIES.body.tasks.map((t) => t[0])).toContain(full);
    expect(ABILITIES.speak_up.tasks.map((t) => t[0])).toContain(taskFor({ saved: undefined, coach: null, sprint: null, pattern: null, date }).full);
  });
  it("small counts like full, and what an older card says about its practice still holds", () => {
    expect(taskSaid(card(date, { task_done: "small" }))).toBe("small");
    expect(taskSaid(card(date, { practice_done: true }))).toBe("full");
    expect(taskSaid(card(date, { practice_done: false }))).toBe("no");
    expect(taskSaid(card(date))).toBeNull();
    expect(taskSaid(undefined)).toBeNull();
  });
});

describe("after a stop", () => {
  it("a stop is two days in a row without it, today not counted", () => {
    expect(stopped(did("2026-12-26"), date)).toBe(false);
    expect(stopped(did("2026-12-25"), date)).toBe(true);
    expect(stopped([...did("2026-12-25"), card("2026-12-27", { task_done: "no" })], date)).toBe(true);
    expect(stopped([...did("2026-12-25"), card(date, { task_done: "small" })], date)).toBe(false);
  });
  it("someone who never began has not stopped", () => {
    expect(stopped([], date)).toBe(false);
    expect(stopped([card("2026-12-20", { task_done: "no" })], date)).toBe(false);
  });
  it("says how fast he was back, next to the time before if that took longer", () => {
    // Away 4 days, then 2.
    const cards = did("2026-12-15", "2026-12-20", "2026-12-21", "2026-12-24", "2026-12-27");
    expect(backFaster(cards, date)).toEqual({ days: 2, before: 2 });
    expect(backFaster(did("2026-12-15", "2026-12-20", "2026-12-23"), "2026-12-24")).toEqual({ days: 2, before: 4 });
    expect(backFaster(did("2026-12-20"), "2026-12-21")).toBeNull();
    expect(backFaster(did("2026-12-15", "2026-12-20"), "2026-12-21")).toEqual({ days: 4, before: null });
    // It took longer this time. Nobody needs to read that.
    expect(backFaster(did("2026-12-10", "2026-12-13", "2026-12-20"), "2026-12-21")).toEqual({ days: 6, before: null });
  });
  it("never while he is away", () => {
    expect(backFaster(did("2026-12-15", "2026-12-20"), "2026-12-23")).toBeNull();
    expect(backFaster(did("2026-12-15", "2026-12-20"), "2026-12-22")).toEqual({ days: 4, before: null });
  });
});
