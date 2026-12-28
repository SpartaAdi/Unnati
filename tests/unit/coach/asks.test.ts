import { describe, expect, it } from "vitest";
import { ABILITY_KEYS } from "@/lib/coach/abilities";
import { type Ask, type EveningAnswer, type Kind, KINDS, type MonthAnswer, readAnswer, readAsk, type ReviewAnswer } from "@/lib/coach/asks";
import { inputFor } from "@/lib/server/instructions";
import { ANSWERS, ASKS } from "./ask-samples";

const copy = <T>(value: T): T => structuredClone(value);
const SENT = "About Rahul. My number is 98765 43210.";

describe("a request", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAsk(copy(ASKS[kind]))).toEqual(ASKS[kind]));

  it.each(["tough", "good", "evening"] as const)("%s also goes through from an older copy of the app", (kind) => {
    const old = copy(ASKS[kind]);
    for (const field of ["about", "areas", "feared", "lifted", "told", "profile", "notMe", "levels", "traits", "tasks"] as const) delete old.known[field];
    // It still sends two things that nobody reads any more.
    Object.assign(old.known, { practice: { key: "walk", done: false }, mine: [{ pattern: "held_back", thought: "If I speak up, they think less of me." }] });
    expect(readAsk(old)).toEqual(old);
    expect(inputFor(old)).not.toMatch(/Activities they did|about themselves|scored|before a meeting|work on|How they see themselves|Their tasks|think less/i);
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
    for (const ask of [{ ...ASKS.tough, text }, { ...ASKS.tough, asked: { question: "Why?", answer: text } }, { ...ASKS.evening, known: { ...ASKS.evening.known, about: text } }])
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
    ["a score of 11 among his areas", { ...ASKS.tough, known: { ...ASKS.tough.known, areas: { scores: { ...ASKS.month.scores, health: 11 }, before: null, days: {} } } }],
    ["a fear without words", { ...ASKS.tough, known: { ...ASKS.tough.known, feared: [{ when: "today, morning", feared: "", came: null, went: null }] } }],
    ["a text about him without end", { ...ASKS.tough, known: { ...ASKS.tough.known, about: "a".repeat(40_001) } }],
    ["a pattern it does not know", { ...ASKS.tough, pattern: "zebra" }],
    ["no words", { ...ASKS.tough, text: "  " }],
    ["words without end", { ...ASKS.tough, text: "a".repeat(40_001) }],
    ["a score of 11", { ...ASKS.month, scores: { ...ASKS.month.scores, health: 11 } }],
    ["a page of the Sunday that is the app's own", { ...ASKS.sunday, page: 1 }],
    ["an area it does not know", { ...ASKS.sunday, area: "garden" }],
    ["an ability of his own", { ...ASKS.tough, known: { ...ASKS.tough.known, levels: [{ ability: "zebra", level: 1 }] } }],
    ["a sixth level", { ...ASKS.tough, known: { ...ASKS.tough.known, levels: [{ ability: "calm", level: 6 }] } }],
    ["a task with its date", { ...ASKS.tough, known: { ...ASKS.tough.known, tasks: [{ when: "2026-12-21", task: "x", said: null }] } }],
    ["a side of him that is not one of five", { ...ASKS.tough, known: { ...ASKS.tough.known, traits: { ...ASKS.tough.known.traits, goals: ["zebra"] } } }],
    ["a date", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "2026-12-21, morning" }] }],
    ["a clock time", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], when: "today, 14:05" }] }],
    ["an id in a line", { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[1], id: "7" }] }],
    ["no lines", { ...ASKS.evening, lines: [] }],
    ["words in the counts", { ...ASKS.tough, known: { ...ASKS.tough.known, digest: { ...ASKS.tough.known.digest, note: "x" } } }],
    ["an activity of his own", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "zebra", helped: 1, tried: 1 }] } }],
    ["words among the activities", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "walk", helped: 1, tried: 1, note: "x" }] } }],
    ["half an activity", { ...ASKS.tough, known: { ...ASKS.tough.known, lifted: [{ activity: "walk", helped: 0.5, tried: 1 }] } }],
  ];
  it.each(broken)("is refused with %s", (_, value) => expect(readAsk(value)).toBeNull());

  it("is refused with danger in any text", () => {
    const text = "I want to end my life";
    const places: Ask[] = [
      { ...ASKS.tough, text },
      { ...ASKS.tough, known: { ...ASKS.tough.known, plan: [text] } },
      { ...ASKS.tough, asked: { question: "Why?", answer: text } },
      { ...ASKS.message, text },
      { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[0], asked: { question: "Why?", answer: text } }] },
      { ...ASKS.tough, known: { ...ASKS.tough.known, tasks: [{ when: "today", task: text, said: null }] } },
      { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[0], went: text }] },
      { ...ASKS.evening, lines: [{ ...ASKS.evening.lines[0], feared: text }] },
      { ...ASKS.tough, known: { ...ASKS.tough.known, noticed: text } },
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
    ["month", { abilities: [{ ...(ANSWERS.month as MonthAnswer).abilities[0], belief: guess }, (ANSWERS.month as MonthAnswer).abilities[1]] }],
    ["review", { noticed: guess }],
    ["message", { side: guess }],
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

describe("what a Sunday adds up to", () => {
  const review = ANSWERS.review as ReviewAnswer;
  const read = (change: object, ask = ASKS.review) => readAnswer(ask, { ...review, ...change }, SENT) as ReviewAnswer;
  it("proves only what is his, in an entry that is there, once", () => {
    const right = review.proofs[0];
    for (const wrong of [{ n: 0 }, { n: 2 }, { ability: "zebra" }, { ability: "close" }, { level: 6 }, { level: "3" }])
      expect(read({ proofs: [{ ...right, ...wrong }] }).proofs).toEqual([]);
    expect(read({ proofs: [right, { ...right, level: 5 }] }).proofs).toEqual([right]);
    expect(read({ proofs: "none" }).proofs).toEqual([]);
    const nothing = { ...ASKS.review, known: { ...ASKS.review.known, levels: undefined } };
    expect(read({}, nothing).proofs).toEqual([]);
  });
  it("can only suggest to close a line that is there", () => {
    expect(read({ closed: [1, 1, 2, 0, "1"] }).closed).toEqual([1]);
    expect(read({ closed: null }).closed).toEqual([]);
  });
  it("changes no plan without a new line for it", () => {
    for (const change of [null, { ability: "none", how: "" }, { ability: "calm", how: "" }, { ability: "zebra", how: "If a, I b." }]) expect(read({ change }).change).toBeNull();
  });
  it("sets two sentences side by side only when asked, and only two that are there", () => {
    expect(read({}).pair).toEqual(review.pair);
    expect(read({}, { ...ASKS.review, pair: false }).pair).toBeNull();
    expect(read({ pair: { ...review.pair, now: { in: "entry", n: 7, words: "x" } } }).pair).toBeNull();
    expect(read({ pair: { then: { in: "about", n: 1, words: "" }, now: null } }).pair).toBeNull();
  });
});

it("proves something only by what is new: the last two days in the evening, the week on a Sunday", () => {
  const line = ASKS.review.lines[0];
  const lines = ["today, morning", "yesterday, night", "3 days ago, evening", "9 days ago, evening"].map((when) => ({ ...line, when }));
  const proofs = lines.map((_, i) => ({ n: i + 1, ability: "calm", level: 3 }));
  const found = (ask: Ask, extra: object) => (readAnswer(ask, { ...extra, proofs }, SENT) as { proofs?: { n: number }[] }).proofs?.map((p) => p.n);
  expect(found({ ...ASKS.evening, lines }, ANSWERS.evening)).toEqual([1, 2]);
  expect(found({ ...ASKS.review, lines }, ANSWERS.review)).toEqual([1, 2, 3]);
  // A page he has just brought in, from whenever.
  const page = { ...line, when: "40 days ago, journal", fresh: true as const };
  expect(found({ ...ASKS.evening, lines: [page, lines[3]] }, ANSWERS.evening)).toEqual([1]);
});

describe("questions about his week", () => {
  const read = (questions: unknown, page: 2 | 3 = 2) => readAnswer({ ...ASKS.sunday, page }, { questions }, SENT);
  const one = { question: "What did you want them to know?", about: { n: 1, words: "nobody asked" } };
  it("name a sentence of his, or stand alone", () => {
    expect(read([one])).toEqual({ questions: [one] });
    for (const wrong of [{ n: 0, words: "" }, { n: 9 }, { words: "a".repeat(401) }, { n: null, words: null }])
      expect(read([{ ...one, about: { ...one.about, ...wrong } }])).toEqual({ questions: [{ question: one.question, about: null }] });
  });
  it("are three on the second page and two on the third", () => {
    expect(read(Array(5).fill(one))).toMatchObject({ questions: { length: 3 } });
    expect(read(Array(5).fill(one), 3)).toMatchObject({ questions: { length: 2 } });
    expect(read([{ ...one, question: "" }])).toBeNull();
    expect(read([])).toBeNull();
  });
});

it("takes all his abilities, or he would get no answer at all any more", () => {
  const levels = ABILITY_KEYS.map((ability) => ({ ability, level: 2 }));
  expect(readAsk({ ...ASKS.tough, known: { ...ASKS.tough.known, levels } })).not.toBeNull();
});

describe("a calmer version of his message", () => {
  const read = (calmer: unknown, text = "Look at https://x.example/plan now!") => readAnswer({ ...ASKS.message, text }, { ...ANSWERS.message, calmer }, text) as { calmer: string | null };
  it("keeps its paragraphs and his own link, and no other", () => {
    expect(read("Hi,\n\n\n\nplease  look at https://x.example/plan\n**today**.").calmer).toBe("Hi,\n\nplease look at https://x.example/plan\ntoday.");
    expect(read("See https://y.example").calmer).toBeNull();
  });
  it("is left out when his own is fine, or when it can't be used", () => {
    for (const none of [null, 7, "You could end your life.", "a".repeat(6_001)]) expect(read(none).calmer).toBeNull();
    // Only an empty one means that his own is fine. It stays that when the device reads it once more.
    expect(read(" ").calmer).toBe("");
    expect(read("").calmer).toBe("");
  });
});

describe("one question back", () => {
  it("is never followed by a second", () => {
    const asked = { question: "What helped?", answer: "Walking home." };
    for (const kind of ["tough", "good"] as const) {
      const ask = { ...ASKS[kind], asked };
      expect(readAsk(copy(ask))).toEqual(ask);
      expect(readAnswer(ask, ANSWERS[kind], SENT)).not.toHaveProperty("ask");
    }
  });
  it("and a habit are left out when they can't be used, and the reply stays", () => {
    for (const none of ["", undefined, "a".repeat(300), "Did your mother do that?"]) {
      const reply = readAnswer(ASKS.tough, { ...ANSWERS.tough, ask: none, habit: none }, SENT);
      expect(reply).toMatchObject({ words: (ANSWERS.tough as { words: string }).words });
      expect(reply).not.toHaveProperty("ask");
      expect(reply).not.toHaveProperty("habit");
    }
  });
});

describe("an answer", () => {
  it.each(KINDS)("%s goes through as it is", (kind) => expect(readAnswer(copy(ASKS[kind]), copy(ANSWERS[kind]), SENT)).toEqual(ANSWERS[kind]));

  it("says danger even when everything else is missing", () => {
    expect(readAnswer(ASKS.tough, { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.good, { danger: true, worked: "" }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, danger: false }, SENT)).toEqual(ANSWERS.tough);
    for (const kind of ["talk", "profile", "month", "sunday", "review", "message"] as const) expect(readAnswer(ASKS[kind], { danger: true }, SENT)).toEqual({ danger: true });
    expect(readAnswer(ASKS.month, { ...ANSWERS.month, danger: false }, SENT)).toEqual(ANSWERS.month);
  });
  it("loses its Markdown and its line breaks", () =>
    expect(readAnswer(ASKS.good, { worked: "**You** said\n`it`.", win: false }, SENT)).toEqual({ worked: "You said it.", win: false }));
  it("takes an empty pattern as none", () => expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, pattern: "none" }, SENT)).toMatchObject({ pattern: null }));
  it("can do without the small version of a task: the app has its own", () => {
    for (const small of [undefined, "", "a".repeat(121)]) {
      expect(readAnswer(ASKS.evening, { ...ANSWERS.evening, small }, SENT)).toEqual({ ...ANSWERS.evening, small: null });
      expect(readAnswer(ASKS.month, { ...ANSWERS.month, small }, SENT)).toEqual({ ...ANSWERS.month, small: null });
    }
  });
  it("has no empty list of proofs", () => expect(readAnswer(ASKS.evening, { ...ANSWERS.evening, proofs: [] }, SENT)).not.toHaveProperty("proofs"));

  it("can do without a sentence for the activity: the app has its own", () => {
    for (const todo of [undefined, "", "a".repeat(181), "Tell [Person 9] now.", "Read https://x.example", 7])
      expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, todo }, SENT)).toEqual({ ...ANSWERS.tough, todo: null });
    expect(readAnswer(ASKS.evening, { ...ANSWERS.evening, todo: "" }, SENT)).toEqual({ ...ANSWERS.evening, todo: null });
  });
  it("still says nothing at all when that sentence means harm", () => {
    expect(readAnswer(ASKS.tough, { ...ANSWERS.tough, todo: "You could end your life." }, SENT)).toMatchObject({ todo: null });
  });

  const tough = ANSWERS.tough as object;
  const month = ANSWERS.month as MonthAnswer;
  const evening = ANSWERS.evening as EveningAnswer;
  const wrong: [string, Kind, unknown][] = [
    ["not an object", "tough", "no"],
    ["a step that is not in the app", "tough", { ...tough, now: "scream" }],
    ["an activity that is not in the app", "tough", { ...tough, activity: "scream" }],
    ["no activity", "evening", { ...ANSWERS.evening, activity: undefined }],
    ["a plan with an activity that is not in the app", "month", { ...month, abilities: [{ ...month.abilities[0], activity: "scream" }, month.abilities[1]] }],
    ["a way that is not in the app", "tough", { ...tough, way: "wait" }],
    ["a feeling that is not in the app", "tough", { ...tough, feeling: "Furious" }],
    ["a pattern that is not in the app", "tough", { ...tough, pattern: "anger" }],
    ["81 characters under it", "tough", { ...tough, under: "a".repeat(81) }],
    ["an empty line", "tough", { ...tough, fact: " " }],
    ["a missing line", "tough", { ...tough, words: undefined }],
    ["a placeholder written wrong", "good", { worked: "You told [Person1].", win: true }],
    ["a placeholder in words", "good", { worked: "You told [person one].", win: true }],
    ["a placeholder of its own", "good", { worked: "You told [Person A].", win: true }],
    ["a link", "good", { worked: "Read https://x.example", win: true }],
    ["medicine", "good", { worked: "Ask about medication.", win: true }],
    ["harm", "evening", { ...ANSWERS.evening, note: "You could end your life." }],
    ["a placeholder it never got", "tough", { ...tough, words: "Tell [Person 9] now." }],
    ["the same without brackets", "tough", { ...tough, words: "Tell Person 9 now." }],
    ["an amount it never got", "tough", { ...tough, words: "Ask for [amount]." }],
    ["no task", "evening", { ...evening, focus: "" }],
    ["a hard feeling to aim for", "evening", { ...ANSWERS.evening, feel: "Low" }],
    ["nothing to remember", "evening", { ...ANSWERS.evening, remember: "" }],
    ["too much to remember", "evening", { ...ANSWERS.evening, remember: "a".repeat(161) }],
    ["only one ability", "month", { ...month, abilities: month.abilities.slice(0, 1) }],
    ["the same ability twice", "month", { ...month, abilities: [month.abilities[0], month.abilities[0]] }],
    ["a sixth level", "month", { ...month, abilities: [{ ...month.abilities[0], level: 6 }, month.abilities[1]] }],
    ["no belief behind an ability", "month", { ...month, abilities: [{ ...month.abilities[0], belief: "" }, month.abilities[1]] }],
    ["a win that is a word", "good", { worked: "Fine", win: "yes" }],
  ];
  it.each(wrong)("is no use with %s", (_, kind, value) => expect(readAnswer(ASKS[kind], value, SENT)).toBeNull());
});
