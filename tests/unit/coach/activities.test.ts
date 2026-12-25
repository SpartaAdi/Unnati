import { describe, expect, it } from "vitest";
import {
  ACTIVITIES,
  ACTIVITY_FITS,
  ACTIVITY_KEYS,
  activityOrder,
  dayOf,
  isWritten,
  lineOf,
  todoNow,
  todosAbout,
  todosFor,
  whatLifts,
  withMinutes,
} from "@/lib/coach/activities";
import type { ToughReply } from "@/lib/coach/asks";
import { PATTERN_KEYS } from "@/lib/coach/playbook";
import type { RecordOf } from "@/lib/records";
import { ANSWERS } from "./ask-samples";
import { check, did } from "./make";

const DAY = "2026-12-21";
const at = (time: string, date = DAY) => ({ local_date: date, created_at: `${date}T${time}:00.000Z` });
const sprint = {
  feeling_shifts: [{ from: "replaying", to: "Settled", how: "I name it.", activity: "talk", todo: "Tell your wife once." }],
} as Pick<RecordOf<"sprints">, "feeling_shifts">;

describe("the ten", () => {
  it("each fit something, and each pattern has at least three", () => {
    expect([...new Set(Object.values(ACTIVITY_FITS).flat())].sort()).toEqual([...ACTIVITY_KEYS].sort());
    for (const key of PATTERN_KEYS) expect(new Set(ACTIVITY_FITS[key]).size, key).toBeGreaterThanOrEqual(3);
  });
  it("offer one without writing for each pattern, for when he has thought enough", () => {
    for (const key of PATTERN_KEYS) expect(ACTIVITY_FITS[key].some((a) => !isWritten(a)), key).toBe(true);
  });
  it("are short, and take 5 to 20 minutes", () => {
    for (const { name, minutes, todo, steps } of Object.values(ACTIVITIES)) {
      expect(minutes).toBeGreaterThanOrEqual(5);
      expect(minutes).toBeLessThanOrEqual(20);
      expect(name.length).toBeLessThanOrEqual(24);
      for (const line of [todo, ...steps]) expect(line.length, line).toBeLessThanOrEqual(90);
    }
  });
  it("say how long, and what to do", () => {
    expect(withMinutes("walk")).toBe("Walk without my phone, 15 minutes");
    expect(lineOf({ activity: "walk", todo: null })).toBe(ACTIVITIES.walk.todo);
    expect(lineOf({ activity: "walk", todo: "Round the block." })).toBe("Round the block.");
  });
});

describe("which one first", () => {
  it("is what fits, until his own answers say otherwise", () => {
    expect(activityOrder("worried", [])).toEqual(ACTIVITY_FITS.worried);
    const rows = [did({ activity: "worry", lighter: false }), did({ activity: "walk" })];
    expect(activityOrder("worried", rows)).toEqual(["walk", "loosen", "worry"]);
    expect(activityOrder(null, [])).toHaveLength(3);
  });
  it("is what he planned for it, with the sentence from his plan", () => {
    const all = todosAbout("replaying", { rows: [], sprint });
    expect(all[0]).toEqual({ activity: "talk", todo: "Tell your wife once." });
    expect(all.slice(1)).toEqual(ACTIVITY_FITS.replaying.map((activity) => ({ activity, todo: null })));
    expect(todosAbout("worried", { rows: [], sprint })[0]).toEqual({ activity: "worry", todo: null });
  });
  it("counts how often it was lighter", () => {
    const rows = [did(), did(), did({ lighter: false }), did({ activity: "write", lighter: false }), did({ activity: "talk" }), did({ activity: "thank", lighter: null })];
    expect(whatLifts(rows)).toEqual([
      { activity: "talk", helped: 1, tried: 1 },
      { activity: "walk", helped: 2, tried: 3 },
      { activity: "write", helped: 0, tried: 1 },
    ]);
  });
});

describe("the one for today", () => {
  const now = (fields: Partial<Parameters<typeof todoNow>[0]> = {}) =>
    todoNow({ checks: [], rows: [], sprint: null, coach: null, mostly: null, practice: "door", date: DAY, ...fields });
  const reply: ToughReply = { ...ANSWERS.tough, activity: "loosen", todo: "Lie down after the call." } as ToughReply;

  it("is nothing while there is nothing to go on", () => {
    expect(now()).toBeNull();
    expect(now({ checks: [check({ ...at("06:00"), side: "good" }), check({ ...at("07:00"), is_private: true }), check(at("06:00", "2026-12-20"))] })).toBeNull();
  });
  it("comes from what came up most, then from the advice, then from the newest hard entry", () => {
    const hard = check(at("07:00"), { pattern: "worried" });
    expect(now({ mostly: "off_plan" })).toEqual({ todo: { activity: "walk", todo: null }, entry: null });
    const coach = { activity: "thank" as const, todo: "Thank Asha." };
    expect(now({ mostly: "off_plan", coach })).toEqual({ todo: coach, entry: null });
    expect(now({ mostly: "off_plan", coach, checks: [check(at("06:00"), { pattern: "tension" }), hard] })).toEqual({
      todo: { activity: "worry", todo: null },
      entry: hard.id,
    });
  });
  it("takes Gemini's from the reply, unless he said that it missed or it is from before", () => {
    const of = (r: object) => now({ checks: [check(at("07:00"), { pattern: "worried", reply: r as ToughReply })] });
    expect(of(reply)).toMatchObject({ todo: { activity: "loosen", todo: "Lie down after the call." } });
    expect(of({ ...reply, todo: null })).toMatchObject({ todo: { activity: "loosen", todo: null } });
    expect(of({ ...reply, missed: true })).toMatchObject({ todo: { activity: "worry" } });
    expect(of({ ...reply, activity: undefined })).toMatchObject({ todo: { activity: "worry" } });
  });
  it("advice from before there were activities is passed over", () => {
    expect(now({ mostly: "off_plan", coach: {} })).toMatchObject({ todo: { activity: "walk" } });
  });
  it("is not the same kind of thing as the practice", () => {
    expect(now({ mostly: "off_plan", practice: "walk" })).toMatchObject({ todo: { activity: "write" } });
  });
  it("is done once he did one, until something hard comes up after it", () => {
    const row = did(at("08:00"));
    const before = check(at("07:00"), { pattern: "worried" });
    expect(now({ rows: [did(at("09:00", "2026-12-20"))], mostly: "off_plan" })).toMatchObject({ entry: null });
    expect(now({ rows: [row], checks: [before], mostly: "off_plan" })).toEqual({ did: row });
    const after = check(at("09:00"), { pattern: "worried" });
    expect(now({ rows: [row], checks: [before, after] })).toMatchObject({ entry: after.id });
    // What he wrote for it is no new hard moment, also if it is saved a second later.
    expect(now({ rows: [row], checks: [before, check({ ...at("08:01"), source: "activity" })] })).toEqual({ did: row });
  });
});

describe("the ones for an entry", () => {
  const reply = { ...ANSWERS.tough, activity: "walk", todo: "Round the block." } as ToughReply;
  const all = (fields: object = {}, about: object = {}) => todosFor(check(fields, { pattern: "worried", ...about }), { rows: [], sprint: null });

  it("start with Gemini's, and name none twice", () => {
    expect(all({}, { reply })).toEqual([
      { activity: "walk", todo: "Round the block." },
      { activity: "worry", todo: null },
      { activity: "loosen", todo: null },
    ]);
    expect(all({}, { reply: { ...reply, missed: true } })[0]).toEqual({ activity: "worry", todo: null });
  });
  it("are none for what he wrote to feel better, or keeps private", () => {
    expect(all({ source: "activity" })).toEqual([]);
    expect(all({ is_private: true })).toEqual([]);
    expect(all({ side: "good" })).toEqual([]);
  });
});

describe("the day it belongs to", () => {
  const ZONE = "Asia/Kolkata";
  it("is the one it was begun for, until 4 am, and else today", () => {
    expect(dayOf("2026-12-21", new Date("2026-12-21T23:55:00+05:30"), ZONE)).toBe("2026-12-21");
    expect(dayOf("2026-12-21", new Date("2026-12-22T00:10:00+05:30"), ZONE)).toBe("2026-12-21");
    expect(dayOf("2026-12-22", new Date("2026-12-22T00:20:00+05:30"), ZONE)).toBe("2026-12-22");
    // A box left open over night.
    expect(dayOf("2026-12-21", new Date("2026-12-22T08:00:00+05:30"), ZONE)).toBe("2026-12-22");
  });
});
