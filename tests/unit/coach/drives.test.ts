import { describe, expect, it } from "vitest";
import {
  type Drive,
  confirmed,
  decide,
  driveFor,
  drivers,
  merged,
  originOf,
  quoteOf,
  refused,
  thenAndNow,
  weekQuestion,
} from "@/lib/coach/drives";
import { PLAYBOOK } from "@/lib/coach/playbook";
import type { RecordOf } from "@/lib/records";
import { check, situation } from "./make";

const ZONE = "Asia/Kolkata";
const SUNDAY = "2026-12-20";
const at = (day: string, time = "16:00") => new Date(`${day}T${time}:00+05:30`).toISOString();
const hard = (day: string, fields = {}, about = {}) =>
  check({ local_date: day, created_at: at(day), note: "They cut me off", ...fields }, { pattern: "unheard", ...about });
const three = [hard("2026-12-10"), hard("2026-12-14"), hard("2026-12-18")];
const count = (checks: ReturnType<typeof check>[], situations: ReturnType<typeof situation>[] = []) =>
  drivers({ checks, situations, timeZone: ZONE }, SUNDAY);

describe("what drives him", () => {
  it("needs three hard moments on three days", () => {
    expect(count([...three.slice(1), hard("2026-12-18")])).toEqual([]);
    expect(count(three)).toMatchObject([{ pattern: "unheard", times: 3, place: null, part: "afternoon", hours: null }]);
  });
  it("counts what he keeps here, and never what is private, good, too old or after that Sunday", () => {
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
    const [driver] = count([...three, calm], [
      closed(a, a.local_date, "18:00"),
      closed(b, "2026-12-15", "00:30"), // after midnight in his time zone
      closed(c, c.local_date, "17:00", "let_go"),
    ]);
    expect(driver).toMatchObject({ hours: 2, entries: [c.id, b.id, a.id], proof: { said: [a.id], calm: [calm.id] } });
  });
});

const drive = (fields: Partial<Drive> = {}): Drive => ({
  pattern: "unheard",
  trigger: "Being cut off",
  thought: "If they don't agree, I failed.",
  does: "I go quiet",
  truer: "My job is to be clear.",
  origin: null,
  ...fields,
});
const row = (local_date: string, beliefs: Drive[], fields = {}) =>
  ({ id: `p-${local_date}`, local_date, beliefs, week: { read: [] }, interview: null, ...fields }) as unknown as RecordOf<"profiles">;
const plan = {
  feeling_shifts: [{ from: "unheard", to: "Grounded", how: "I finish." }],
  belief_shifts: [{ from: "The plan's thought", to: "The plan's truer one" }],
} as RecordOf<"sprints">;

describe("the thought behind it", () => {
  const [driver] = count(three);
  const pick = (profiles: RecordOf<"profiles">[], sprint: RecordOf<"sprints"> | null = null) =>
    driveFor(driver, { profiles, checks: three, sprint }, SUNDAY);

  it("is his own first, then Gemini's, the plan's and the playbook's", () => {
    const [mine, theirs] = [drive({ thought: "Mine", mine: true }), drive({ thought: "Gemini's" })];
    expect(pick([row("2026-12-13", [mine]), row(SUNDAY, [theirs])], plan)?.thought).toBe("Mine");
    expect(pick([row(SUNDAY, [theirs])], plan)?.thought).toBe("Gemini's");
    expect(pick([], plan)).toEqual({ pattern: "unheard", trigger: null, thought: "The plan's thought", does: null, truer: "The plan's truer one", origin: null });
    expect(pick([])?.thought).toBe(PLAYBOOK.unheard.belief.from);
  });
  it("is his no longer once he takes it back, however long ago he said it", () => {
    const rows = [row("2026-12-06", [drive({ thought: "Old", mine: true })]), row(SUNDAY, [drive({ thought: "Old", mine: null })])];
    expect(confirmed(rows)).toEqual([]);
    expect(refused(rows)).toEqual([]);
    // It stands there like a thought he has not judged yet.
    expect(pick(rows)).toMatchObject({ thought: "Old" });
    expect(pick(rows)?.mine ?? null).toBeNull();
    // A week later it is not his either.
    expect(pick([rows[0], row("2026-12-13", rows[1].beliefs!)])?.thought).not.toBe("Old");
  });
  it("is not Gemini's once an entry behind it is gone", () => {
    const gone = row(SUNDAY, [drive({ thought: "Gemini's" })], { week: { read: ["not there"] } });
    expect(pick([gone])?.thought).toBe(PLAYBOOK.unheard.belief.from);
  });
  it("goes for the week after Not me, and comes back only with another one", () => {
    const no = (thought: string, day: string) => row(day, [drive({ thought, mine: false })]);
    expect(pick([no("Gemini's", SUNDAY)], plan)).toBeNull();
    expect(pick([no("the plan's thought ", "2026-12-13")], plan)?.thought).toBe(PLAYBOOK.unheard.belief.from);
    expect(pick([no("The plan's thought", "2026-12-06"), no(PLAYBOOK.unheard.belief.from, "2026-12-13")], plan)).toBeNull();
    expect(pick([row("2026-12-06", [drive({ mine: true })]), no("If they don't agree, I failed.", "2026-12-13")])?.thought).not.toBe("If they don't agree, I failed.");
  });
  it("lists what he confirmed, and what he refused", () => {
    const rows = [
      row("2026-12-06", [drive({ thought: "Old", mine: true }), drive({ pattern: "unfair", thought: "No", mine: false })]),
      row("2026-12-13", [drive({ thought: "New", mine: true }), drive({ pattern: "tension", thought: "Maybe" })]),
    ];
    expect(confirmed(rows).map((d) => d.thought)).toEqual(["New"]);
    expect(refused(rows)).toEqual([{ pattern: "unfair", thought: "No" }]);
    expect(confirmed([rows[1], row(SUNDAY, [drive({ thought: "New", mine: false })])])).toEqual([]);
  });
});

describe("his answer, and Gemini's words", () => {
  it("is one per pattern, and can be taken back", () => {
    const [said, other] = [drive({ mine: true }), drive({ pattern: "tension" })];
    expect(decide([drive(), other], drive(), true)).toEqual([other, said]);
    expect(decide([other, said], drive(), null)).toEqual([other, drive({ mine: null })]);
    expect(decide([other, said], drive())).toEqual([other, drive()]);
  });
  it("never replaces what he has decided", () => {
    const said = drive({ thought: "Mine", mine: true });
    expect(merged([said, drive({ pattern: "tension", thought: "Old" })], [drive({ thought: "New" }), drive({ pattern: "tension", thought: "New" })])).toEqual([
      said,
      drive({ pattern: "tension", thought: "New" }),
    ]);
  });
});

describe("a quote", () => {
  const text = "Long day.  At home,\nnobody asked what I thought. So I went to bed.";
  const entry = check({ id: "e", note: text });
  const origin = originOf("at home, nobody asked what I thought.", { table: "mood_checks", id: "e", text });
  it("is looked up where he wrote it", () => {
    expect(origin).toMatchObject({ table: "mood_checks", id: "e" });
    expect(JSON.stringify(origin)).not.toContain("nobody");
    expect(quoteOf(origin, [entry], [])).toBe("At home, nobody asked what I thought.");
    const answer = row(SUNDAY, [], { interview: [{ question: "Q", answer: text, at: at(SUNDAY) }] });
    expect(quoteOf(originOf("nobody asked", { table: "profiles", id: answer.id, text }), [], [answer])).toBe("nobody asked");
  });
  it("is gone with the entry, or once those words change", () => {
    expect(quoteOf(origin, [], [])).toBeNull();
    expect(quoteOf(origin, [{ ...entry, note: `x${text}` }], [])).toBeNull();
    expect(quoteOf(origin, [{ ...entry, is_private: true }], [])).toBeNull();
    expect(quoteOf(null, [entry], [])).toBeNull();
  });
  it("must stand there word for word", () => {
    for (const words of ["nobody asked me", "", "  ", "a"]) expect(originOf(words, { table: "mood_checks", id: "e", text })).toBeNull();
    expect(originOf("don't", { table: "mood_checks", id: "e", text: "I don’t know" })).not.toBeNull();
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

it("asks another question each week, when Gemini has none", () => {
  const four = ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"].map((sunday) => weekQuestion(sunday, null));
  expect(new Set(four).size).toBe(4);
  expect(weekQuestion(SUNDAY, "What did you need then?")).toBe("What did you need then?");
});
