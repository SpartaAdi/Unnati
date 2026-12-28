import { describe, expect, it } from "vitest";
import { asFacts, type FoundFact, linesOf, newOnes, notMe, orphans, PART_KEYS, reanchor, saidIn, sendable, sourceOf } from "@/lib/coach/facts";
import type { Origin } from "@/lib/coach/origin";
import { check, fact, settings, talk } from "./make";

const TEXT = "I teach maths at a school. When my sister calls late, I stay awake. My choir helps me.";
const about = { table: "app_settings" as const, id: "about", text: TEXT };
const from = (words: string, text = about): Origin => sourceOf(words, text)!;
const texts = { about: [about], told: [{ table: "talk" as const, id: "t1", text: "On Sundays I bake bread with my nephew." }], entry: [] };
const found = (line: string, words: string, more: Partial<FoundFact> = {}): FoundFact => ({ part: "now", line, more: null, from: [{ in: "about", n: 1, words }], ...more });

describe("the lines of his profile", () => {
  it("stand in eight parts, without what he said is not him", () => {
    const [one, two, no, old] = [
      fact({ line: "You teach maths.", mine: true, created_at: "2026-12-28T10:00:00.000Z" }),
      fact({ line: "You sing in a choir.", created_at: "2026-12-28T10:00:01.000Z" }),
      fact({ line: "You hate noise.", mine: false }),
      fact({ line: "You live alone.", mine: true, until: "2026-12-30" }),
    ];
    const lines = linesOf([two, old, no, one]);
    expect(Object.keys(lines)).toEqual(PART_KEYS);
    expect(lines.now).toEqual({ now: [one, two], before: [old] });
    expect(lines.people).toEqual({ now: [], before: [] });
    expect(newOnes([two, old, no, one])).toEqual([two]);
  });
});

describe("a line from the AI", () => {
  it("is kept with the place where he said it", () => {
    const { lines: [line] } = asFacts([found("You teach maths.", "teach Maths at a school")], texts, []);
    expect(line).toEqual({ part: "now", line: "You teach maths.", more: null, sources: [from("teach maths at a school")] });
    expect(TEXT.slice(line.sources[0].from, line.sources[0].to)).toBe("teach maths at a school");
    const { lines: [other] } = asFacts([found("You bake.", "I bake bread", { from: [{ in: "told", n: 1, words: "I bake bread" }] })], texts, []);
    expect(other.sources[0]).toMatchObject({ table: "talk", id: "t1" });
  });
  it("is dropped without a source, and keeps the source that is right", () => {
    expect(asFacts([found("You are a painter.", "I paint every day")], texts, []).lines).toEqual([]);
    expect(asFacts([found("You teach.", "x", { from: [{ in: "told", n: 7, words: "I bake bread" }] })], texts, []).lines).toEqual([]);
    const two = found("You teach.", "", { from: [{ in: "about", n: 1, words: "I am a pilot" }, { in: "about", n: 1, words: "I teach maths" }] });
    expect(asFacts([two], texts, []).lines[0].sources).toEqual([from("I teach maths")]);
  });
  it("is dropped when it stands there already, when he refused it, or when he closed it", () => {
    for (const had of [fact({ line: "you teach maths" }), fact({ line: "You teach maths!", mine: false }), fact({ line: "You teach maths.", until: "2026-12-30" })])
      expect(asFacts([found("You teach maths.", "I teach maths")], texts, [had]).lines).toEqual([]);
    const twice = [found("You teach maths.", "I teach maths"), found("You teach maths", "I teach maths")];
    expect(asFacts(twice, texts, []).lines).toHaveLength(1);
  });
  it("comes in no greater number than its part takes at once, and never fills a part for good", () => {
    const many = (n: number, at = 0) => Array.from({ length: n }, (_, i) => found(`Line number ${at + i}`, "I teach maths"));
    expect(asFacts(many(7), texts, []).lines).toHaveLength(4);
    const had = Array.from({ length: 6 }, (_, i) => fact({ line: `Old ${i}`, mine: true }));
    expect(asFacts(many(7), texts, had).lines).toHaveLength(4);
    const full = Array.from({ length: 11 }, (_, i) => fact({ line: `Old ${i}`, mine: true }));
    expect(asFacts(many(7), texts, full).lines).toHaveLength(1);
  });
  it("makes the short summary once, and leaves it alone after that", () => {
    const short = found("You care for many people.", "I teach maths", { part: "short" });
    expect(asFacts([short], texts, []).lines).toHaveLength(1);
    expect(asFacts([short], texts, [fact({ part: "short", line: "Another one" })]).lines).toEqual([]);
  });
});

describe("what goes along with a request", () => {
  const may = (o: Origin) => o.id !== "kept";
  it("is what stands, marked as sure or not", () => {
    const lines = [
      fact({ line: "You teach.", mine: true, sources: [from("I teach maths")] }),
      fact({ line: "You sing.", sources: [from("My choir")] }),
      fact({ line: "You hate noise.", mine: false, sources: [from("My choir")] }),
      fact({ line: "You live alone.", mine: true, until: "2026-12-30", sources: [from("My choir")] }),
    ];
    expect(sendable(lines, may)).toEqual([
      { id: lines[0].id, part: "now", line: "You teach.", sure: true },
      { id: lines[1].id, part: "now", line: "You sing.", sure: false },
    ]);
    expect(notMe(lines, () => true)).toEqual(["You hate noise."]);
    const rests = fact({ line: "Your sister shouts.", mine: false, sources: [from("My choir")] });
    expect(notMe([rests], () => false)).toEqual([]);
    expect(notMe([rests], () => true)).toEqual(["Your sister shouts."]);
  });
  it("waits for his yes on what drives him", () => {
    const more = { trigger: "A late call", does: "You stay awake", truer: "It can wait" };
    const drive = fact({ part: "drives", line: "If I sleep, I let her down.", more, sources: [from("I stay awake")] });
    expect(sendable([drive], may)).toEqual([]);
    expect(sendable([{ ...drive, mine: true }], may)).toEqual([{ id: drive.id, part: "drives", line: drive.line, sure: true, more }]);
  });
  it("is not what rests only on something that stays here", () => {
    const kept = { ...from("My choir"), id: "kept" };
    expect(sendable([fact({ sources: [kept] })], may)).toEqual([]);
    expect(sendable([fact({ sources: [kept, from("I teach maths")] })], may)).toHaveLength(1);
    expect(sendable([fact({ line: "I wrote this", mine: true, sources: [] })], may)).toHaveLength(1);
  });
  it("is never about danger", () => {
    expect(sendable([fact({ line: "I want to kill myself", mine: true, sources: [] })], may)).toEqual([]);
  });
});

describe("when his texts change", () => {
  it("finds each quote again after he edited the text before it", () => {
    const [a, b, other] = [
      fact({ sources: [from("I teach maths")] }),
      fact({ sources: [from("My choir"), { ...from("My choir"), id: "t1", table: "talk" }] }),
      fact({ sources: [] }),
    ];
    const after = `A new first sentence. ${TEXT}`;
    const changed = reanchor([a, b, other], { table: "app_settings", id: "about" }, TEXT, after);
    expect(changed.map((c) => c.id)).toEqual([a.id, b.id]);
    const [{ from: start, to }] = changed[1].sources!;
    expect(after.slice(start, to)).toBe("My choir");
    expect(changed[1].sources![1]).toEqual(b.sources![1]);
  });
  it("leaves a line alone whose words are gone, and one that did not move", () => {
    const line = fact({ sources: [from("My choir")] });
    expect(reanchor([line], about, TEXT, "Something else")).toEqual([]);
    expect(reanchor([line], about, TEXT, `${TEXT} And more.`)).toEqual([]);
  });
  it("a line goes only when everything it rests on is known to be deleted", () => {
    const gone = (o: Origin) => o.id === "gone";
    const at = (id: string) => ({ ...from("My choir"), id });
    const [one, two, his] = [fact({ sources: [at("gone")] }), fact({ sources: [at("gone"), at("here")] }), fact({ mine: true, sources: [] })];
    expect(orphans([one, two, his], gone)).toEqual([one.id]);
    expect(orphans([one, two, his], () => false)).toEqual([]);
  });
});

it("counts only the lines whose words are nowhere in what he told", () => {
  const had = [fact({ line: "You teach maths." })];
  const lines = [found("You teach maths.", "I teach maths"), found("You paint.", "I paint every day"), found("You sing.", "My choir helps me")];
  expect(asFacts(lines, texts, had)).toMatchObject({ lines: [{ line: "You sing." }], lost: 1 });
});

describe("his own words behind a line", () => {
  const row = settings({ memory: TEXT });
  const answer = talk({ answer: "Bread calms me!\nI bake on Sundays, with my nephew", local_date: "2026-12-28" });
  const entry = check({ note: "He was late. I waited.", local_date: "2026-12-27", is_private: false });
  const saved = { checks: [entry], talk: [answer], settings: row };
  const at = (words: string, table: Origin["table"], id: string, text: string) => saidIn(sourceOf(words, { table, id, text })!, saved);
  it("are the whole sentence, with the day he said it", () => {
    expect(at("my sister calls late", "app_settings", row.id, TEXT)).toEqual({ words: "When my sister calls late, I stay awake.", day: null });
    expect(at("bake on Sundays", "talk", answer.id, answer.answer!)).toEqual({ words: "I bake on Sundays, with my nephew", day: "2026-12-28" });
    expect(at("I waited", "mood_checks", entry.id, entry.note!)).toEqual({ words: "I waited.", day: "2026-12-27" });
  });
  it("are gone with what he told, and stay private with a private entry", () => {
    const from = sourceOf("I waited", { table: "mood_checks", id: entry.id, text: entry.note! })!;
    expect(saidIn(from, { ...saved, checks: [] })).toBeNull();
    expect(saidIn(from, { ...saved, checks: [{ ...entry, is_private: true }] })).toBeNull();
    expect(saidIn(from, { ...saved, checks: [{ ...entry, note: "Something else" }] })).toBeNull();
  });
  it("are only the words themselves in a text without an end", () => {
    const text = `${"and then ".repeat(60)}my knee hurt${" and so on".repeat(60)}`;
    expect(saidIn(sourceOf("my knee hurt", { table: "talk", id: answer.id, text })!, { ...saved, talk: [{ ...answer, answer: text }] })?.words).toBe("my knee hurt");
  });
});

it("does not bring back a thought he has said No to elsewhere", () => {
  const thought = found("You are never good enough.", "I stay awake", { part: "drives" });
  expect(asFacts([thought], texts, [], ["You are never good enough"]).lines).toEqual([]);
  expect(asFacts([thought], texts, []).lines).toHaveLength(1);
});
it("sends no more lines than the server takes", () => {
  const many = Array.from({ length: 230 }, (_, i) => fact({ line: `Line ${i}`, mine: true }));
  expect(sendable(many, () => true)).toHaveLength(200);
});
