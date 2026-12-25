import { describe, expect, it } from "vitest";
import { type Ask, type Kind, KINDS, readAnswer, readAsk, type PlanAnswer, type WeekAnswer } from "@/lib/coach/asks";
import { PATTERN_KEYS } from "@/lib/coach/playbook";
import { FITS, PRACTICE_KEYS } from "@/lib/coach/practices";
import { inputFor } from "@/lib/server/instructions";
import { ANSWERS, ASKS } from "./ask-samples";

const copy = <T>(value: T): T => structuredClone(value);
const SENT = "About [Person 1] and [Name 1].";

describe("a request", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAsk(copy(ASKS[kind]))).toEqual(ASKS[kind]));

  it.each(["tough", "good", "evening", "week"] as const)("%s also goes through from the app before there were activities", (kind) => {
    const old = copy(ASKS[kind]);
    delete old.known.lifted;
    expect(readAsk(old)).toEqual(old);
    expect(inputFor(old)).not.toContain("Activities they did");
  });

  const broken: [string, unknown][] = [
    ["nothing", null],
    ["a kind it does not know", { ...ASKS.tough, kind: "chat" }],
    ["one field too many", { ...ASKS.tough, email: "x" }],
    ["one field too few", { kind: "tough", text: "x", feeling: null, pattern: null }],
    ["a feeling of his own", { ...ASKS.tough, feeling: "zebra" }],
    ["a pattern it does not know", { ...ASKS.tough, pattern: "zebra" }],
    ["no words", { ...ASKS.tough, text: "  " }],
    ["words without end", { ...ASKS.tough, text: "a".repeat(40_001) }],
    ["a score of 11", { ...ASKS.plan, scores: { ...ASKS.plan.scores, health: 11 } }],
    ["no answers yet", { ...ASKS.plan, told: [] }],
    ["a date", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "2026-12-21, morning" }] }],
    ["a clock time", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "today, 14:05" }] }],
    ["an id in a line", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], id: "7" }] }],
    ["no lines", { ...ASKS.evening, lines: [] }],
    ["words in the counts", { ...ASKS.tough, known: { ...ASKS.tough.known, digest: { ...ASKS.tough.known.digest, note: "x" } } }],
    ["a thought of someone else's list", { ...ASKS.tough, known: { ...ASKS.tough.known, mine: [{ pattern: "zebra", thought: "x" }] } }],
    ["a line that is about nothing we know", { ...ASKS.week, lines: [{ ...ASKS.week.lines[0], about: "zebra" }] }],
    ["four patterns to explain", { ...ASKS.week, explain: PATTERN_KEYS.slice(0, 4) }],
    ["six answers", { ...ASKS.week, told: Array(6).fill(ASKS.week.told[0]) }],
    ["an activity of his own", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "zebra", helped: 1, tried: 1 }] } }],
    ["words among the activities", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "walk", helped: 1, tried: 1, note: "x" }] } }],
    ["half an activity", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "walk", helped: 0.5, tried: 1 }] } }],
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
      { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[0], feared: text }] },
      { ...ASKS.tough, known: { ...ASKS.tough.known, mine: [{ pattern: "unfair", thought: text }] } },
      { ...ASKS.tough, known: { ...ASKS.tough.known, noticed: text } },
      { ...ASKS.week, told: [{ question: "Why?", answer: text }] },
      { ...ASKS.week, refused: [{ pattern: "unfair", thought: text }] },
    ];
    for (const place of places) expect(readAsk(place)).toBeNull();
  });
});

describe("where he comes from", () => {
  const guess = "Maybe it is how your father spoke to you as a child.";
  const places: [Kind, object][] = [
    ["tough", { story: guess }],
    ["tough", { under: "What your parents never gave you." }],
    ["good", { worked: guess }],
    ["evening", { note: guess }],
    ["evening", { remember: guess }],
    ["question", { question: "Was your childhood like that?" }],
    ["plan", { plans: [{ ...(ANSWERS.plan as PlanAnswer).plans[0], belief: guess }] }],
    ["week", { change: { pattern: "unheard", how: guess } }],
  ];
  it.each(places)("is never guessed in a %s answer", (kind, change) => {
    const value = { ...ANSWERS[kind], ...change };
    expect(readAnswer(ASKS[kind], value, SENT)).toBeNull();
    expect(readAnswer(ASKS[kind], value, `${SENT} My father, my parents, my childhood, as a child.`)).not.toBeNull();
  });
  it("is something else than the child he writes about", () => {
    const read = (story: string, sent: string) => readAnswer(ASKS.tough, { ...ANSWERS.tough, story }, `${SENT} ${sent}`);
    expect(read("Maybe your child was only tired.", "My son shouted at dinner")).not.toBeNull();
    expect(read("Maybe your child was only tired.", "The meeting ran late")).toBeNull();
    expect(read("Maybe you were shouted at as a child.", "My son shouted at dinner")).toBeNull();
  });
});

describe("the reasons in a week", () => {
  const week = ANSWERS.week as WeekAnswer;
  const [drive] = week.drives;
  const read = (change: object, sent = SENT) => readAnswer(ASKS.week, { ...week, ...change }, sent) as WeekAnswer;
  it("lose one that is wrong, and keep the rest", () => {
    const wrong = [
      { pattern: "unfair" },
      { pattern: "zebra" },
      { thought: "a".repeat(141) },
      { trigger: "a".repeat(61) },
      { thought: "nobody likes  me" }, // he said that this is not him
      { thought: "Your father never listened." },
      { does: "You act like the child you were." },
      { truer: "बचपन की बात है।" },
      { thought: "Tell [Person 9]." },
      { thought: "" },
    ];
    for (const change of wrong) expect(read({ drives: [{ ...drive, ...change }] })).toEqual({ ...week, drives: [] });
    expect(read({ drives: [drive, { ...drive, thought: "Again" }] }).drives).toEqual([drive]);
    expect(read({ drives: "none" }).drives).toEqual([]);
  });
  it("may speak of what he wrote himself", () => {
    const drives = [{ ...drive, thought: "My father was right." }];
    expect(read({ drives }, "My Father shouted").drives).toEqual(drives);
    expect(read({ noticed: "It may come from your father." })).toBeNull();
    expect(read({ noticed: "It may come from your father." }, "my father").noticed).toContain("father");
  });
  it("can do without a trigger, and without a place it comes from", () => {
    expect(read({ drives: [{ ...drive, trigger: "", does: " " }] }).drives).toEqual([{ ...drive, trigger: null, does: null }]);
    const origins = [null, { from: "none", n: 0, words: "" }, { from: "line", n: 3, words: "x" }, { from: "answer", n: 2, words: "x" }, { from: "line", n: 1, words: "a".repeat(161) }];
    for (const origin of origins) expect(read({ drives: [{ ...drive, origin }] }).drives).toEqual([{ ...drive, origin: null }]);
    const told = { from: "answer", n: 1, words: "my first job" };
    expect(read({ drives: [{ ...drive, origin: told }] }).drives[0].origin).toEqual(told);
  });
  it("can do without a question", () => {
    for (const question of ["", undefined, "a".repeat(141), "Did your mother do that?"]) expect(read({ question })).toEqual({ ...week, question: null });
  });
});

describe("an answer", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAnswer(copy(ASKS[kind]), copy(ANSWERS[kind]), SENT)).toEqual(ANSWERS[kind]));

  it("says danger even when everything else is missing", () => {
    expect(readAnswer(ASKS.tough, { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.good, { danger: true, worked: "" }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, danger: false }, SENT)).toEqual(ANSWERS.tough);
    expect(readAnswer(ASKS.question, { danger: true, question: "" }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.plan, { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.week, { danger: true, drives: [] }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.plan, { ...ANSWERS.plan, danger: false }, SENT)).toEqual(ANSWERS.plan);
  });
  it("loses its Markdown and its line breaks", () =>
    expect(readAnswer(ASKS.good, { worked: "**You** said\n`it`.", win: false }, SENT)).toEqual({ worked: "You said it.", win: false }));
  it("takes an empty pattern as none", () => {
    expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, pattern: "none" }, SENT)).toMatchObject({ pattern: null });
    expect(readAnswer(ASKS.week, { ...ANSWERS.week, change: null }, SENT)).toMatchObject({ change: null });
  });

  it("can do without a sentence for the activity: the app has its own", () => {
    for (const todo of [undefined, "", "a".repeat(181), "Tell [Person 9] now.", "Read https://x.example", 7])
      expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, todo }, SENT)).toEqual({ ...ANSWERS.tough, todo: null });
    expect(readAnswer(ASKS.evening, { ...ANSWERS.evening, todo: "" }, SENT)).toEqual({ ...ANSWERS.evening, todo: null });
  });
  it("still says nothing at all when that sentence means harm", () => {
    expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, todo: "You could end your life." }, SENT)).toMatchObject({ todo: null });
  });

  const tough = ANSWERS.tough as object;
  const plan = ANSWERS.plan as PlanAnswer;
  const wrong: [string, Kind, unknown][] = [
    ["not an object", "tough", "no"],
    ["a step that is not in the app", "tough", { ...tough, now: "scream" }],
    ["an activity that is not in the app", "tough", { ...tough, activity: "scream" }],
    ["no activity", "evening", { ...ANSWERS.evening, activity: undefined }],
    ["a plan with an activity that is not in the app", "plan", { ...plan, plans: [{ ...plan.plans[0], activity: "scream" }] }],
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
    ["a hard feeling to aim for", "evening", { ...ANSWERS.evening, feel: "Low" }],
    ["nothing to remember", "evening", { ...ANSWERS.evening, remember: "" }],
    ["too much to remember", "evening", { ...ANSWERS.evening, remember: "a".repeat(161) }],
    ["no plans", "plan", { ...plan, plans: [] }],
    ["four plans", "plan", { ...plan, plans: Array(4).fill(plan.plans[0]) }],
    ["the same pattern twice", "plan", { ...plan, plans: [plan.plans[0], plan.plans[0]] }],
    ["no belief behind a pattern", "plan", { ...plan, plans: [{ ...plan.plans[0], belief: "" }] }],
    ["a win that is a word", "good", { worked: "Fine", win: "yes" }],
  ];
  it.each(wrong)("is no use with %s", (_, kind, value) => expect(readAnswer(ASKS[kind], value, SENT)).toBeNull());
});

it("has two or three practices for every pattern, and uses all of them", () => {
  for (const pattern of PATTERN_KEYS) expect([2, 3]).toContain(FITS[pattern].length);
  expect(new Set(Object.values(FITS).flat())).toEqual(new Set(PRACTICE_KEYS));
});
