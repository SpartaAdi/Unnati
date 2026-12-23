import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPattern } from "@/lib/coach/playbook";
import { read, type Past } from "@/lib/coach/read";

describe("what happened", () => {
  it.each([
    ["He cut me off three times in the review and nobody let me finish.", "unheard"],
    ["I couldn't convince the client about the pricing", "unheard"],
    ["They gave the UAE accounts to someone else, it's not fair", "unfair"],
    ["My manager took credit for my work", "unfair"],
    ["The demo didn't go the way I planned", "off_plan"],
    ["I felt I was losing control of the conversation", "off_plan"],
    ["I didn't say anything in the meeting. Why didn't I just tell him?", "held_back"],
    ["I kept quiet but it showed on my face", "held_back"],
    ["I keep thinking about what she said yesterday", "replaying"],
    ["Can't get that chat message out of my head", "replaying"],
    ["He spoke to me very rudely in front of the team", "criticised"],
    ["I feel like I'm not good enough for this role", "not_enough"],
    ["Everyone else closes deals faster than me", "not_enough"],
    ["Too many things on my plate, back to back calls all day", "too_much"],
    ["Had an argument with my wife about the weekend", "tension"],
    ["What if I don't hit my number this quarter", "worried"],
    ["Worried about the India pipeline", "worried"],
    ["usne meri baat nahi suni", "unheard"],
    ["maine kuch nahi bola aur ab soch raha hoon", "held_back"],
    ["dimag mein wahi baat ghoom rahi hai", "replaying"],
    ["boss ne sabke saamne daant diya", "criticised"],
    ["biwi se jhagda ho gaya", "tension"],
    ["ye toh galat hai, mere saath hi kyun", "unfair"],
    ["बहुत काम है, टाइम ही नहीं मिल रहा", "too_much"],
    ["मैंने कुछ नहीं बोला", "held_back"],
    ["उसने मेरी बात नहीं सुनी", "unheard"],
  ])("%s", (text, pattern) => {
    const reading = read(text);
    expect(reading.pattern).toBe(pattern);
    expect(reading.side).toBe("tough");
  });
});

describe("how it felt", () => {
  it.each([
    ["Feeling calm after the gym", "good", "Calm"],
    ["So grateful for dinner with my family", "good", "Grateful"],
    ["Finally relieved, the contract is signed", "good", "Relieved"],
    ["Really frustrated today", "tough", "Frustrated"],
    ["I'm anxious about tomorrow", "tough", "Anxious"],
    ["completely drained", "tough", "Drained"],
    ["bahut gussa aa raha hai", "tough", "Irritable"],
    ["mann shaant hai aaj", "good", "Calm"],
    ["आज बहुत अच्छा लगा", "good", null],
    ["बहुत थक गया हूँ", "tough", "Drained"],
  ])("%s", (text, side, feeling) => {
    const reading = read(text);
    expect(reading.side).toBe(side);
    if (feeling) expect(reading.feeling).toBe(feeling);
  });

  it("turns a feeling round after 'not'", () => {
    expect(read("I'm not happy with how that went").side).toBe("tough");
    expect(read("I wasn't angry at all, actually fine").side).toBe("good");
    expect(read("accha nahi laga").side).toBe("tough");
    expect(read("gussa nahi aaya, theek tha").side).toBe("good");
  });

  it("gives the words after 'but' more weight", () => {
    expect(read("The morning was good but the call left me frustrated").side).toBe("tough");
    expect(read("I was nervous but it went really well").side).toBe("good");
  });

  it("does not guess when there is nothing to go on", () => {
    for (const text of ["", "Met Rahul at 3", "Tuesday", "aaj office gaya"]) {
      expect(read(text)).toMatchObject({ side: null, feeling: null, pattern: null, handled: false });
    }
  });

  it("measures how strong it is", () => {
    expect(read("a bit annoyed").strength).toBe(1);
    expect(read("I am extremely frustrated and so angry, very unfair!!").strength).toBe(3);
  });
});

describe("the same situation, handled differently", () => {
  it.each([
    ["He interrupted me again but I stayed calm and finished my point", "unheard"],
    ["Usually I keep quiet. This time I told him clearly what I needed.", "held_back"],
    ["The client changed the plan last minute and I handled it calmly", "off_plan"],
    ["usne beech mein toka par main shaant raha aur apni baat poori ki", "unheard"],
  ])("%s", (text, pattern) => {
    expect(read(text)).toMatchObject({ handled: true, side: "good", pattern });
  });

  it("does not praise keeping it in", () => {
    expect(read("I stayed quiet but inside I was boiling").handled).toBe(false);
  });
});

it("knows work from home", () => {
  expect(read("My wife was upset with me").place).toBe("home");
  expect(read("The client was rude to me in the meeting").place).toBe("work");
  expect(read("I feel low").place).toBeNull();
});

it("learns from what he said earlier entries were", () => {
  const text = "Another forecast session with Vikram";
  expect(read(text).pattern).toBeNull();
  const past: Past[] = [
    { note: "Forecast session with Vikram, lost the thread", pattern: "criticised" },
    { note: "Vikram again. That forecast tone.", pattern: "criticised" },
    { note: "Lunch near the office", pattern: "tension" },
  ];
  expect(read(text, { past }).pattern).toBe("criticised");
});

it("takes his word for how it felt", () => {
  const cutOff = "He interrupted me again but I stayed calm and finished my point";
  expect(read(cutOff, { felt: "good" })).toMatchObject({ side: "good", pattern: "unheard", handled: true });
  expect(read(cutOff, { felt: "tough" })).toMatchObject({ side: "tough", handled: false });
  expect(read("He interrupted me again", { felt: "tough" })).toMatchObject({ side: "tough", pattern: "unheard" });
  expect(read("Tea with my wife", { felt: "tough" }).side).toBe("tough");
  expect(read("Tea with my wife", { felt: "good" })).toMatchObject({ pattern: null, handled: false });
});

const rows = (file: string): { text: string; side: string; pattern: string | null; also?: string[] }[] =>
  readFileSync(`tools/reader/${file}.jsonl`, "utf8").trim().split("\n").map((line) => JSON.parse(line));
const exam = rows("exam").filter((r) => r.side === "tough" && isPattern(r.pattern));
const guess = (text: string, past: Past[] = []) => read(text, { felt: "tough", past }).pattern;
const fits = (row: (typeof exam)[number], found: string | null) => [row.pattern, ...(row.also ?? [])].includes(found);

it("one correction is enough for the same words", () => {
  const missed = exam.filter((row) => !fits(row, guess(row.text)));
  expect(missed.length).toBeGreaterThan(15);
  for (const row of missed) {
    const pattern = row.pattern as Past["pattern"];
    expect(guess(row.text, [{ note: row.text, pattern }]), row.text).toBe(pattern);
    // Nearly the same words, the next day.
    expect(guess(`Again today. ${row.text}`, [{ note: row.text, pattern }]), row.text).toBe(pattern);
  }
});

it("goes by his latest answer for the same words", () => {
  const note = "Vikram and the forecast session";
  expect(guess(note, [{ note, pattern: "unheard" }, { note, pattern: "criticised" }])).toBe("criticised");
});

it("does not read worse the more he has written", () => {
  const wrong = (past: Past[]) => exam.filter((row) => { const p = guess(row.text, past); return p && !fits(row, p); }).length;
  const hard = rows("examples").filter((r) => r.side === "tough" && isPattern(r.pattern));
  const unheard = hard.filter((r) => r.pattern === "unheard");
  const others = hard.filter((r) => r.pattern !== "unheard");
  const nth = <T,>(list: T[], i: number) => list[(i * 37) % list.length];
  // A life in which half of what goes wrong is not being heard.
  const history = Array.from({ length: 200 }, (_, i) => (i % 2 ? nth(unheard, i) : nth(others, i))).map(
    ({ text, pattern }) => ({ note: text, pattern }) as Past,
  );
  const fresh = wrong([]);
  const counts = [40, 100, 200].map((n) => wrong(history.slice(0, n)));
  console.log("wrong of", exam.length, { fresh, counts });
  for (const count of counts) expect(count).toBeLessThanOrEqual(fresh + 3);
});
