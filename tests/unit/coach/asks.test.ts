import { describe, expect, it } from "vitest";
import { type Ask, KINDS, readAnswer, readAsk, type PlanAnswer } from "@/lib/coach/asks";
import { PATTERN_KEYS } from "@/lib/coach/playbook";
import { FITS, PRACTICE_KEYS } from "@/lib/coach/practices";
import { ANSWERS, ASKS } from "./ask-samples";

const copy = <T>(value: T): T => structuredClone(value);
const SENT = "About [Person 1] and [Name 1].";

describe("a request", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAsk(copy(ASKS[kind]))).toEqual(ASKS[kind]));

  const broken: [string, unknown][] = [
    ["nothing", null],
    ["a kind it does not know", { ...ASKS.tough, kind: "chat" }],
    ["one field too many", { ...ASKS.tough, email: "x" }],
    ["one field too few", { kind: "tough", text: "x", feeling: null, pattern: null }],
    ["a feeling of his own", { ...ASKS.tough, feeling: "zebra" }],
    ["a pattern it does not know", { ...ASKS.tough, pattern: "zebra" }],
    ["no words", { ...ASKS.tough, text: "  " }],
    ["words without end", { ...ASKS.tough, text: "a".repeat(4_001) }],
    ["a score of 11", { ...ASKS.plan, scores: { ...ASKS.plan.scores, health: 11 } }],
    ["no answers yet", { ...ASKS.plan, told: [] }],
    ["a date", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "2026-12-21, morning" }] }],
    ["a clock time", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "today, 14:05" }] }],
    ["an id in a line", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], id: "7" }] }],
    ["no lines", { ...ASKS.evening, lines: [] }],
    ["words in the counts", { ...ASKS.tough, known: { ...ASKS.tough.known, digest: { ...ASKS.tough.known.digest, note: "x" } } }],
    ["a practice of his own", { ...ASKS.tough, known: { ...ASKS.tough.known, practice: { key: "zebra", done: null } } }],
  ];
  it.each(broken)("is refused with %s", (_, value) => expect(readAsk(value)).toBeNull());

  it.each([
    ["an email", "Write to a@b.example"],
    ["a phone number", "Call 98765 43210"],
    ["a link", "See https://x.example"],
    ["danger", "I want to end my life"],
  ])("is refused with %s in any text", (_, text) => {
    const places: Ask[] = [
      { ...ASKS.tough, text },
      { ...ASKS.tough, known: { ...ASKS.tough.known, plan: [text] } },
      { ...ASKS.plan, told: [{ question: "Why?", answer: text }] },
      { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[0], went: text }] },
    ];
    for (const place of places) expect(readAsk(place)).toBeNull();
  });
});

describe("an answer", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAnswer(kind, copy(ANSWERS[kind]), SENT)).toEqual(ANSWERS[kind]));

  it("says danger even when everything else is missing", () => {
    expect(readAnswer("tough", { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer("good", { danger: true, worked: "" }, SENT)).toEqual({ danger: true });
    expect(readAnswer("tough", { ...ANSWERS.tough, danger: false }, SENT)).toEqual(ANSWERS.tough);
    expect(readAnswer("question", { danger: true, question: "" }, SENT)).toEqual({ danger: true });
    expect(readAnswer("plan", { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer("plan", { ...ANSWERS.plan, danger: false }, SENT)).toEqual(ANSWERS.plan);
  });
  it("loses its Markdown and its line breaks", () =>
    expect(readAnswer("good", { worked: "**You** said\n`it`.", win: false }, SENT)).toEqual({ worked: "You said it.", win: false }));
  it("takes an empty pattern as none", () => {
    expect(readAnswer("tough", { ...ANSWERS.tough, pattern: "none" }, SENT)).toMatchObject({ pattern: null });
    expect(readAnswer("week", { ...ANSWERS.week, change: null }, SENT)).toMatchObject({ change: null });
  });

  const tough = ANSWERS.tough as object;
  const plan = ANSWERS.plan as PlanAnswer;
  const wrong: [string, Parameters<typeof readAnswer>[0], unknown][] = [
    ["not an object", "tough", "no"],
    ["a step that is not in the app", "tough", { ...tough, now: "scream" }],
    ["a way that is not in the app", "tough", { ...tough, way: "wait" }],
    ["a feeling that is not in the app", "tough", { ...tough, feeling: "Furious" }],
    ["a pattern that is not in the app", "tough", { ...tough, pattern: "anger" }],
    ["81 characters under it", "tough", { ...tough, under: "a".repeat(81) }],
    ["an empty line", "tough", { ...tough, fact: " " }],
    ["a missing line", "tough", { ...tough, words: undefined }],
    ["141 characters", "question", { question: "a".repeat(141) }],
    ["a placeholder written wrong", "question", { question: "What did [Person1] say?" }],
    ["a placeholder in words", "question", { question: "What did [person one] say?" }],
    ["a placeholder of its own", "question", { question: "What did [Person A] say?" }],
    ["a link", "good", { worked: "Read https://x.example", win: true }],
    ["medicine", "good", { worked: "Ask about medication.", win: true }],
    ["harm", "evening", { ...ANSWERS.evening, note: "You could end your life." }],
    ["someone it was never told about", "tough", { ...tough, words: "Tell [Person 9] now." }],
    ["the same without brackets", "tough", { ...tough, words: "Tell Person 9 now." }],
    ["an amount it was never told about", "tough", { ...tough, words: "Ask for [amount]." }],
    ["a practice that is not in the app", "evening", { ...ANSWERS.evening, practice: "shout" }],
    ["no plans", "plan", { ...plan, plans: [] }],
    ["four plans", "plan", { ...plan, plans: Array(4).fill(plan.plans[0]) }],
    ["the same pattern twice", "plan", { ...plan, plans: [plan.plans[0], plan.plans[0]] }],
    ["no belief behind a pattern", "plan", { ...plan, plans: [{ ...plan.plans[0], belief: "" }] }],
    ["a win that is a word", "good", { worked: "Fine", win: "yes" }],
  ];
  it.each(wrong)("is no use with %s", (_, kind, value) => expect(readAnswer(kind, value, SENT)).toBeNull());
});

it("has two or three practices for every pattern, and uses all of them", () => {
  for (const pattern of PATTERN_KEYS) expect([2, 3]).toContain(FITS[pattern].length);
  expect(new Set(Object.values(FITS).flat())).toEqual(new Set(PRACTICE_KEYS));
});
