/** The two requests behind his profile, and that everything he told goes along with every other one. */
import { describe, expect, it } from "vitest";
import { type AskOf, readAnswer, readAsk, wordsIn } from "@/lib/coach/asks";
import type { Origin } from "@/lib/coach/origin";
import { eveningAsk, goodAsk, type Material, messageAsk, monthAsk, profileAsk, reviewAsk, speedAsk, stillThere, sundayAsk, talkAsk, toughAsk } from "@/lib/coach/material";
import { inputFor, instructionsFor } from "@/lib/server/instructions";
import { ANSWERS, ASKS } from "./ask-samples";
import { check, fact, talk } from "./make";

const DAY = "2026-12-28";
const SCORES = { health: 3, relationships: 6, career: 5, money: 6 };
const ABOUT = "I teach maths. My sister lives next door, and she calls late.";
const UNSAFE = "I wanted to end my life";
const entry = check({ note: "She called at eleven again", local_date: DAY, created_at: `${DAY}T05:00:00.000Z`, is_private: false });
const all = (fields: Partial<Material> = {}): Material => ({
  checks: [entry],
  situations: [],
  sprint: null,
  cards: [],
  profiles: [],
  activities: [],
  talk: [],
  facts: [],
  proofs: [],
  traits: [],
  abilities: null,
  about: ABOUT,
  reads: true,
  timeZone: "Asia/Kolkata",
  ...fields,
});
const answers = [
  talk({ n: 1, question: "What helps you?", answer: "My choir on Tuesdays", created_at: `${DAY}T04:00:00.000Z` }),
  talk({ n: 2, question: "What do you leave out?", answer: null, skipped: true, created_at: `${DAY}T04:01:00.000Z` }),
  talk({ n: 3, question: "What was hard?", answer: UNSAFE, past: true, created_at: `${DAY}T04:02:00.000Z` }),
];
const from = (table: Origin["table"], id: string): Origin => ({ table, id, from: 0, to: 3, check: "x" });
const again = <T,>(ask: T): T => JSON.parse(JSON.stringify(ask));

describe("everything he told", () => {
  const facts = [
    fact({ part: "people", line: "Your sister calls late.", mine: true, sources: [from("app_settings", "s")] }),
    fact({ part: "helps", line: "Your choir helps you.", sources: [from("talk", answers[0].id)] }),
    fact({ part: "now", line: "You hate noise.", mine: false, sources: [from("app_settings", "s")] }),
  ];
  const saved = all({ talk: answers, facts });
  const asks = [
    toughAsk(entry, saved, DAY),
    goodAsk({ ...entry, side: "good" }, saved, DAY),
    eveningAsk(saved, DAY),
    sundayAsk(saved, DAY, DAY, 2),
    reviewAsk(saved, DAY, DAY, false),
    messageAsk("Send it today.", saved, DAY),
    speedAsk(saved, DAY),
    monthAsk(saved, DAY, SCORES),
    talkAsk(saved, DAY, 9),
    profileAsk(saved, DAY),
  ].map((made) => made!.ask);

  it("goes along with every request, whole and as he wrote it", () => {
    for (const ask of asks) {
      expect(ask.known!.about, ask.kind).toBe(ABOUT);
      expect(ask.known!.told, ask.kind).toEqual([
        { question: "What helps you?", answer: "My choir on Tuesdays" },
        { question: "What was hard?", answer: UNSAFE, past: true },
      ]);
      expect(ask.known!.profile, ask.kind).toEqual([
        { part: "people", line: "Your sister calls late.", sure: true },
        { part: "helps", line: "Your choir helps you.", sure: false },
      ]);
      expect(ask.known!.notMe, ask.kind).toEqual(["You hate noise."]);
      expect(readAsk(again(ask)), ask.kind).toEqual(ask);
      const input = inputFor(ask);
      for (const words of [ABOUT, "My choir on Tuesdays", UNSAFE, "Your sister calls late.", "You hate noise."]) expect(input, ask.kind).toContain(words);
      expect(input).toMatch(/long over/i);
    }
  });
  it("is left out when there is none, so an older server would not refuse it", () => {
    const { known } = toughAsk(entry, all({ about: null }), DAY)!.ask;
    for (const field of ["about", "told", "profile", "notMe"]) expect(known).not.toHaveProperty(field);
  });
  it("a line that rests only on an entry that stays here is not sent", () => {
    const kept = check({ note: "Only here", is_private: false }, { kept: true });
    const line = fact({ line: "You keep this.", sources: [from("mood_checks", kept.id)] });
    expect(toughAsk(entry, all({ checks: [entry, kept], facts: [line] }), DAY)!.ask.known.profile).toBeUndefined();
    const deleted = fact({ line: "You said this once.", sources: [from("talk", "gone")] });
    expect(toughAsk(entry, all({ facts: [deleted] }), DAY)!.ask.known.profile).toBeUndefined();
  });
  it("counts as changed once he changed or deleted an answer", () => {
    const { read } = profileAsk(saved, DAY)!;
    expect(read).toEqual([entry.id, answers[0].id, answers[2].id]);
    expect(stillThere(read, saved, saved)).toBe(true);
    expect(stillThere(read, { ...saved, talk: answers.slice(1) }, saved)).toBe(false);
    expect(stillThere(read, { ...saved, talk: [{ ...answers[0], answer: "My garden" }, ...answers.slice(1)] }, saved)).toBe(false);
  });
});

describe("the next questions", () => {
  it("are asked with how many are left and what he left out", () => {
    const { ask } = talkAsk(all({ talk: answers }), DAY, 9)!;
    expect(ask).toMatchObject({ kind: "talk", left: 9, skipped: ["What do you leave out?"] });
    expect(inputFor(ask)).toMatch(/9 questions left/);
    expect(inputFor(ask)).toContain("What do you leave out?");
  });
  it("need some words of his to build on", () => {
    expect(talkAsk(all({ checks: [], about: null }), DAY, 12)).toBeNull();
    expect(talkAsk(all({ reads: false }), DAY, 12)).toBeNull();
    expect(talkAsk(all({ checks: [], about: null, talk: answers.slice(0, 1) }), DAY, 11)).not.toBeNull();
  });
  const read = (questions: unknown, left = 9) => readAnswer({ ...ASKS.talk, left }, { danger: false, questions }, "My choir. My mother.");
  it("are three at most, and never more than are left", () => {
    const four = ["One?", "Two?", "Three?", "Four?"];
    expect(read(four)).toEqual({ questions: four.slice(0, 3) });
    expect(read(four, 1)).toEqual({ questions: ["One?"] });
  });
  it("lose one that can't be used, and the talk is over without any", () => {
    expect(read(["a".repeat(241), "What about your father?", "What about your mother?"])).toEqual({ questions: ["What about your mother?"] });
    expect(read([])).toEqual({ questions: [] });
    expect(read(["a".repeat(241)])).toBeNull();
    expect(read("What?")).toBeNull();
    expect(readAnswer(ASKS.talk, { danger: true, questions: [] }, "x")).toEqual({ danger: true });
  });
  it("are told to build on everything, at home as much as at work", () => {
    const told = instructionsFor(ASKS.talk);
    expect(told).toMatch(/not only the last answer/);
    expect(told).toMatch(/Never ask for anything they have answered/);
    expect(told).toMatch(/as much as work/);
  });
});

describe("the lines for his profile", () => {
  const ask: AskOf<"profile"> = { ...ASKS.profile, known: { ...ASKS.profile.known, about: ABOUT, told: [{ question: "What helps?", answer: "My choir" }] } };
  const line = { part: "now", line: "You teach maths.", more: { trigger: "", does: "", truer: "" }, from: [{ in: "about", n: 1, words: "I teach maths" }] };
  const read = (...lines: unknown[]) => readAnswer(ask, { danger: false, lines }, wordsIn(ask));

  it("come with the place where he said it", () => {
    expect(read(line)).toEqual({ lines: [{ ...line, more: null }] });
    expect(read({ ...line, from: [{ in: "told", n: 1, words: "My choir" }] })).toMatchObject({ lines: [{ from: [{ in: "told", n: 1 }] }] });
  });
  it.each<[string, object]>([
    ["no source", { from: [] }],
    ["an answer that is not there", { from: [{ in: "told", n: 2, words: "My choir" }] }],
    ["a place that is not there", { from: [{ in: "mail", n: 1, words: "My choir" }] }],
    ["a part that is not there", { part: "diagnosis" }],
    ["too many words", { line: "a".repeat(201) }],
    ["a guess about his parents", { line: "Your father never listened." }],
    ["harm", { line: "You want to end your life." }],
  ])("are left out with %s, and the others stay", (_, wrong) => {
    expect(read({ ...line, ...wrong }, line)).toEqual({ lines: [{ ...line, more: null }] });
    expect(read({ ...line, ...wrong })).toBeNull();
  });
  it("say what sets it off, what he does and what is truer, only for what drives him", () => {
    const drive = { ...line, part: "drives", line: "If I sleep, I let her down.", more: { trigger: "A late call", does: "", truer: "It can wait." } };
    expect(read(drive)).toMatchObject({ lines: [{ more: { trigger: "A late call", does: null, truer: "It can wait." } }] });
    expect(read({ ...drive, more: { ...drive.more, truer: "" } }, line)).toMatchObject({ lines: [{ part: "now" }] });
    expect(read({ ...line, more: drive.more })).toMatchObject({ lines: [{ more: null }] });
  });
  it("can be none, when he told nothing new", () => expect(read()).toEqual({ lines: [] }));
});

describe("the evening", () => {
  it("adds up to three lines from the entries, and can do without", () => {
    const line = { part: "people", line: "Rahul was cold.", more: null, from: [{ in: "entry", n: 1, words: "Rahul was cold" }] };
    const read = (grow: unknown) => readAnswer(ASKS.evening, { ...ANSWERS.evening, grow }, "Rahul was cold") as { grow?: unknown[] };
    expect(read([line, { ...line, line: "Two" }, { ...line, line: "Three" }, { ...line, line: "Four" }]).grow).toHaveLength(3);
    for (const none of [[], undefined, "x", [{ ...line, from: [{ in: "entry", n: 9, words: "x" }] }], [{ ...line, from: [{ in: "about", n: 1, words: "x" }] }]])
      expect(read(none)).toEqual(ANSWERS.evening);
  });
});

describe("hard words about something long over", () => {
  const told = { question: "What was hard?", answer: UNSAFE };
  it("may go once he says that he is safe, and never without", () => {
    const ask = (one: object) => ({ ...ASKS.tough, known: { ...ASKS.tough.known, told: [one] } });
    expect(readAsk(ask({ ...told, past: true }))).not.toBeNull();
    expect(readAsk(ask(told))).toBeNull();
    expect(readAsk(ask({ ...told, past: false }))).toBeNull();
    expect(readAsk(ask({ ...told, past: true, answer: " " }))).toBeNull();
  });
});

it("a plan is made from everything he told, also without new questions", () => {
  const made = monthAsk(all({ talk: answers }), DAY, SCORES)!;
  expect(made.ask).toMatchObject({ kind: "month", scores: SCORES });
  expect(inputFor(made.ask)).toContain("She called at eleven again");
  expect(monthAsk(all({ checks: [], about: null }), DAY, SCORES)).toBeNull();
});
