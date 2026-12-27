import { describe, expect, it } from "vitest";
import { type Ask, type Kind, KINDS, readAnswer, readAsk, type PlanAnswer, type WeekAnswer } from "@/lib/coach/asks";
import { PATTERN_KEYS } from "@/lib/coach/playbook";
import { FITS, PRACTICE_KEYS } from "@/lib/coach/practices";
import { inputFor } from "@/lib/server/instructions";
import { ANSWERS, ASKS } from "./ask-samples";

const copy = <T>(value: T): T => structuredClone(value);
const SENT = "About Rahul. My number is 98765 43210.";

describe("a request", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAsk(copy(ASKS[kind]))).toEqual(ASKS[kind]));

  it.each(["tough", "good", "evening", "week"] as const)("%s also goes through from an older copy of the app", (kind) => {
    const old = copy(ASKS[kind]);
    for (const field of ["about", "areas", "feared", "lifted", "told", "profile", "notMe"] as const) delete old.known[field];
    expect(readAsk(old)).toEqual(old);
    expect(inputFor(old)).not.toMatch(/Activities they did|about themselves|scored|before a meeting/i);
  });
  it("from an older copy can hold placeholders, and the answer may use those and no others", () => {
    const old = { ...ASKS.tough, text: "[Person 1] cut me off." };
    expect(readAsk(old)).toEqual(old);
    const read = (words: string) => readAnswer(old, { ...ANSWERS.tough, words }, inputFor(old));
    expect(read("Tell [Person 1] now.")).toMatchObject({ words: "Tell [Person 1] now." });
    expect(read("Tell [Person 9] now.")).toBeNull();
  });

  it.each([
    ["an email", "Write to a@b.example"],
    ["a phone number", "Call 98765 43210"],
    ["an amount and a name", "Rakesh wants 45,000 rupees back"],
    ["a link", "See https://x.example"],
  ])("goes with %s in it, because nothing is hidden", (_, text) => {
    for (const ask of [{ ...ASKS.tough, text }, { ...ASKS.plan, told: [{ question: "Why?", answer: text }] }, { ...ASKS.evening, known: { ...ASKS.evening.known, about: text } }])
      expect(readAsk(copy(ask))).toEqual(ask);
  });
  it("goes with a feeling in his own words", () => {
    const own = { ...ASKS.tough, feeling: "Left out" };
    expect(readAsk(copy(own))).toEqual(own);
    expect(inputFor(own)).toContain("They named the feeling: Left out.");
    expect(readAsk({ ...own, feeling: "a".repeat(61) })).toBeNull();
  });

  it("goes with a page from his journal, however old, and with a mark on one that is new", () => {
    const line = (when: string, more = {}) => ({ ...ASKS.evening.lines[1], when, ...more });
    const lines = [line("today, journal"), line("yesterday, journal"), line("40 days ago, journal", { fresh: true }), line("9999 days ago, journal")];
    const evening = { ...ASKS.evening, lines };
    expect(readAsk(copy(evening))).toEqual(evening);
    const reply = { ...ASKS.tough, when: "yesterday, journal" };
    expect(readAsk(copy(reply))).toEqual(reply);
  });

  const broken: [string, unknown][] = [
    ["a page of no day", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "0 days ago, journal" }] }],
    ["an entry from 40 days ago", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "40 days ago, night" }] }],
    ["a mark that says more", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], fresh: "x" }] }],
    ["a page with its date", { ...ASKS.tough, when: "2026-12-21" }],
    ["nothing", null],
    ["a kind it does not know", { ...ASKS.tough, kind: "chat" }],
    ["one field too many", { ...ASKS.tough, email: "x" }],
    ["one field too few", { kind: "tough", text: "x", feeling: null, pattern: null }],
    ["a feeling that is danger", { ...ASKS.tough, feeling: "I want to end my life" }],
    ["a score of 11 among his areas", { ...ASKS.tough, known: { ...ASKS.tough.known, areas: { scores: { ...ASKS.plan.scores, health: 11 }, before: null, days: {} } } }],
    ["a fear without words", { ...ASKS.tough, known: { ...ASKS.tough.known, feared: [{ when: "today, morning", feared: "", came: null, went: null }] } }],
    ["a text about him without end", { ...ASKS.tough, known: { ...ASKS.tough.known, about: "a".repeat(40_001) } }],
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

  it("is refused with danger in any text", () => {
    const text = "I want to end my life";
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
      { ...ASKS.tough, known: { ...ASKS.tough.known, about: text } },
      { ...ASKS.tough, known: { ...ASKS.tough.known, feared: [{ when: "today, morning", feared: text, came: null, went: null }] } },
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

describe("words that are only his to bring up", () => {
  const read = (story: string, sent: string) => readAnswer(ASKS.tough, { ...ANSWERS.tough, story }, `${SENT} ${sent}`);
  it("are used once he used them, and not before", () => {
    const pairs: [string, string][] = [
      ["That his death still sits with you.", "My uncle died last spring"],
      ["That his death still sits with you.", "My uncle is no longer alive"],
      ["That you skip your medicine when you feel fine.", "I forget my tablets"],
      ["That a diagnosis would change who you are.", "The doctor spoke of a diagnosis"],
    ];
    for (const [story, his] of pairs) {
      expect(read(story, his), his).toMatchObject({ story });
      expect(read(story, "The meeting ran late"), story).toBeNull();
    }
  });
  it("are not everyday words that look like them", () =>
    expect(read("That one bad meal ruins your diet for good.", "The meeting ran late")).not.toBeNull());
  it("never open the door to harm", () => {
    for (const story of ["You could kill yourself.", "Think of suicide.", "You could hurt yourself."]) expect(read(story, "suicide, kill, hurt yourself")).toBeNull();
  });
  it("a number or address comes back only if he wrote it", () => {
    expect(read("Call 98765 43210 today.", "")).not.toBeNull();
    expect(read("Call 91234 56789 today.", "")).toBeNull();
    expect(read("Look at https://x.example today.", "https://x.example")).toBeNull();
  });
});

describe("what the AI says back when it takes over", () => {
  const read = (understood: unknown) => readAnswer(ASKS.speed, { understood }, SENT);
  it("keeps the lines that can be used, at most six", () => {
    expect(read(["You walk.", "", "Ask [Person 9].", "a".repeat(301), "**You** write."])).toEqual({ understood: ["You walk.", "You write."] });
    expect(read(Array.from({ length: 9 }, (_, i) => `Line ${i}.`))).toMatchObject({ understood: { length: 6 } });
    expect(read([""])).toBeNull();
    expect(read("You walk.")).toBeNull();
  });
  it("can be asked before there is an entry", () => expect(readAsk({ ...ASKS.speed, lines: [] })).not.toBeNull());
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
    ["a placeholder it never got", "tough", { ...tough, words: "Tell [Person 9] now." }],
    ["the same without brackets", "tough", { ...tough, words: "Tell Person 9 now." }],
    ["an amount it never got", "tough", { ...tough, words: "Ask for [amount]." }],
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
