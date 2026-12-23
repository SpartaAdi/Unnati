import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hide, isOrdinary } from "@/lib/coach/hide";
import { CONTACT, PLACEHOLDER } from "@/lib/coach/placeholders";

const one = (text: string, own: string[] = []) => hide([text], own).texts[0];

describe("people", () => {
  it.each([
    ["Vikram cut me off in the Brightwave review", "[Person 1] cut me off in the [Name 1] review"],
    ["Vikram Mehta's mail upset me. VIKRAM did it again", "[Person 1]'s mail upset me. [Person 1] did it again"],
    ["Vikram Mehta’s mail upset me", "[Person 1]’s mail upset me"],
    ["vikram ne meri baat kaat di", "[Person 1] ne meri baat kaat di"],
    ["asha hai ki sab theek hoga. I told Asha", "asha hai ki sab theek hoga. I told [Person 1]"],
    ["Khushi hui aaj. Bahut accha laga", "Khushi hui aaj. Bahut accha laga"],
    // Once a word is a name in a text, it is one at the start of a sentence too.
    ["Khushi hui aaj. Khushi ne phone kiya", "[Person 1] hui aaj. [Person 1] ne phone kiya"],
    ["Hope keeps cutting me off. I told Hope twice. HOPE NEVER LISTENS", "[Person 1] keeps cutting me off. I told [Person 1] twice. [Person 1] NEVER LISTENS"],
    ["Karan keeps cutting me off", "[Person 1] keeps cutting me off"],
    ["[vikram] ne kaha", "[[Person 1]] ne kaha"],
    ["Vikram Mehta [CEO, Brightwave] wrote", "[Person 1] [CEO, [Name 1]] wrote"],
    ["Mr. Zorvane was rude and Zorvane never said sorry", "Mr. [Person 1] was rude and [Person 1] never said sorry"],
    ["zorvane ji ne kaha ki kal aao, phir zorvane gayab", "[Person 1] ji ne kaha ki kal aao, phir [Person 1] gayab"],
    ["I will mark this as done and hope for the best", "I will mark this as done and hope for the best"],
    ["I met Mark and Grace after lunch", "I met [Person 1] and [Person 2] after lunch"],
    ["विक्रम ने फिर टोका, मैं चुप रहा", "[Person 1] ने फिर टोका, मैं चुप रहा"],
    ["Don't call him. We said Don't", "Don't call him. We said Don't"],
    ["Pooja smiled and Kiran left early", "[Person 1] smiled and [Person 2] left early"],
    ["Hope was gone. Will it get better? Mark my words", "Hope was gone. Will it get better? Mark my words"],
    ["Lunch with Neha, Rohan and my wife", "Lunch with [Person 1], [Person 2] and my wife"],
  ])("%s", (text, hidden) => expect(one(text)).toBe(hidden));
});

describe("companies, clients and products", () => {
  it.each([
    ["The Zentrova deal slipped. Zentrova wants a new price", "The [Name 1] deal slipped. [Name 1] wants a new price"],
    ["We lost to Silver Oak Systems today", "We lost to [Name 1] today"],
    ["The demo of FlowPilot froze", "The demo of [Name 1] froze"],
    ["Subject: [Brightwave] new price", "Subject: [[Name 1]] new price"],
    ["I lost the Harbour deal. Harbour never called back", "I lost the [Name 1] deal. [Name 1] never called back"],
  ])("%s", (text, hidden) => expect(one(text)).toBe(hidden));
});

describe("what the coach needs stays", () => {
  it.each([
    "My boss moved the Dubai meeting to Monday on WhatsApp",
    "HE NEVER LISTENS TO ME",
    "He NEVER listens and I am SO tired",
    "I shared the CRM report with HR and the CEO in Q3",
    "Diwali with family in Pune, then a flight to Singapore in January",
    "Boss ne sabke saamne daanta, phir Client ne bhi",
    "He said “Why are you late?” and I froze",
    "I walked 5 m with a 2 l bottle, and/or ran at 6.30am/pm",
    "Felt calm.\nWent to the gym at 7.\n- Slept early",
    "Main kal office gaya tha aur Papa se baat hui",
    "Unhone kaha theek hai. Accha laga",
    "My Hindi and English both got mixed up in front of the Indian and Emirati teams",
    "I'm fine. I've slept. I'll go",
    "sara din kaam kiya, kuch mila nahi, jana tha par abhi tak yahin hoon",
  ])("%s", (text) => expect(one(text)).toBe(text));
});

describe("contacts, amounts and numbers", () => {
  it.each([
    ["Call +91 98765 43210 or a@b.co about ₹12 lakh", "Call [contact] or [contact] about [amount]"],
    ["Sent it to vikram.mehta@brightwave.com, again", "Sent it to [contact], again"],
    ["See www.brightwave.com/pricing and https://x.example/a?b=1", "See [contact] and [contact]"],
    ["Paid on zorvane@okbank and he is @zorvane_x", "Paid on [contact] and he is [contact]"],
    ["My Singapore number is 9123 4567", "My Singapore number is [contact]"],
    ["A deal of Rs. 45,00,000 or USD 50k or 2.5 crore", "A deal of [amount] or [amount] or [amount]"],
    ["paanch lakh ka order gaya", "[amount] ka order gaya"],
    ["They offered 12L, I wanted 18LPA or 1.5 Cr", "They offered [amount], I wanted [amount] or [amount]"],
    ["It was $1.2M, not 3M dollars or 2m usd", "It was [amount], not [amount] or [amount]"],
    ["brightwave.co sent bit.ly/3xY and youtu.be/abC, then zoom.us/j/12345", "[contact] sent [contact] and [contact], then [contact]"],
    ["Order 78452 is stuck since 2026", "Order [number] is stuck since 2026"],
    ["Meeting on 23-12-2026 at 6.30, 7.30 and 8.30", "Meeting on [number] at 6.30, 7.30 and 8.30"],
    ["Ran 5k this morning, 10k steps by noon", "Ran 5k this morning, 10k steps by noon"],
    ["FY 2025-2026 target is 3 meetings a day", "FY 2025-2026 target is 3 meetings a day"],
  ])("%s", (text, hidden) => expect(one(text)).toBe(hidden));
  it("leaves nothing that the server would refuse", () => {
    const text = "Call +91-98765-43210, (022) 2345 6789, a.b+c@d.co.in, b.example.com or +971 50 123 4567.";
    expect(one(text)).not.toMatch(CONTACT);
  });
});

describe("his own list", () => {
  it.each([
    ["ज़ोरवेन ने फिर टोका", ["ज़ोरवेन"], "[Name 1] ने फिर टोका"],
    ["the blue harbour plan failed, Blue Harbour again", ["Blue Harbour"], "the [Name 1] plan failed, [Name 1] again"],
    ["asha hai. asha phir aayi", ["Asha"], "[Person 1] hai. [Person 1] phir aayi"],
    ["annual planning with ann", ["Ann"], "annual planning with [Person 1]"],
    ["He said (maybe) c++ is hard", ["c++", "(", ""], "He said (maybe) [Name 1] is hard"],
    ["mail se: [blue harbour] ka jawab", ["Blue Harbour"], "mail se: [[Name 1]] ka jawab"],
    ["my contact is a@b.co", ["contact"], "my [Name 1] is [contact]"],
  ])("%s", (text, own, hidden) => expect(one(text, own)).toBe(hidden));
});

describe("several texts and the answer", () => {
  const two = hide(["Vikram and Neha argued", "Neha left"], []);
  it("numbers them together", () => expect(two.texts[1]).toBe("[Person 2] left"));
  it("hides a name that Gemini's own question puts first", () =>
    expect(hide(["Asha interrupts you a lot. Since when?", "asha ne phir kiya"], []).texts).toEqual([
      "[Person 1] interrupts you a lot. Since when?",
      "[Person 1] ne phir kiya",
    ]));
  it("puts the names back", () =>
    expect(two.back("Tell person 2: thank you, [Person 1].")).toBe("Tell Neha: thank you, Vikram."));
  it("has no use for an answer about someone it does not know", () => expect(two.back("Ask [Person 7]")).toBeNull());
  it("writes a small name with a capital, and one name of a full one", () => {
    const small = hide(["vikram ne kaha", "Sana Kapoor came"], []);
    expect(small.back("[Person 1] and [Person 2]")).toBe("Vikram and Sana");
  });
  it("puts back an amount only when there was one", () => {
    expect(hide(["They want ₹12 lakh"], []).back("About [amount]: ask why.")).toBe("About ₹12 lakh: ask why.");
    expect(hide(["₹12 lakh, not ₹9 lakh"], []).back("About [amount]: ask why.")).toBe("About the amount: ask why.");
  });
  it("is not confused by a dollar sign in a name", () =>
    expect(hide(["met a$$ap"], ["a$$ap"]).back("Tell [Name 1]")).toBe("Tell A$$ap"));
  it("reads placeholders in any case", () => expect("[person 12]".match(PLACEHOLDER)).toBeTruthy());
});

it("knows everyday words and their forms", () => {
  for (const word of ["Listens", "meeting", "Moved", "kaam", "Quarterly", "tried"]) expect(isOrdinary(word)).toBe(true);
  for (const word of ["Vikram", "Zentrova"]) expect(isOrdinary(word)).toBe(false);
});

describe("the exam, written by someone who has not seen the code", () => {
  interface Line {
    text: string;
    names: string[];
    form: "capital" | "small" | "hindi";
  }
  const lines = readFileSync("tests/unit/coach/names-exam.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l) as Line);
  const WORD = /[\p{L}\p{M}\p{N}]+/gu;
  const count = (words: string[]) => words.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>());

  const mark = (form: Line["form"]) => {
    let names = 0;
    let hidden = 0;
    let others = 0;
    let lost = 0;
    for (const line of lines.filter((l) => l.form === form)) {
      const left = count(one(line.text).replace(/\[(Person|Name) \d+\]/g, " ").match(WORD) ?? []);
      const all = count(line.text.match(WORD) ?? []);
      const named = count(line.names.flatMap((n) => n.match(WORD) ?? []));
      // A name counts as hidden only when no part of it is left over.
      for (const name of line.names) {
        names++;
        const parts = name.match(WORD) ?? [];
        if (parts.every((p) => (left.get(p) ?? 0) <= (all.get(p) ?? 0) - (named.get(p) ?? 0))) hidden++;
      }
      for (const [word, n] of all) {
        const expected = n - (named.get(word) ?? 0);
        others += expected;
        lost += Math.max(0, expected - (left.get(word) ?? 0));
      }
    }
    return { names: (100 * hidden) / names, others: (100 * lost) / others };
  };

  it("hides at least 95 of 100 names with a capital, and at most 2 of 100 other words", () => {
    const { names, others } = mark("capital");
    console.info(
      `capital: ${names.toFixed(1)}% hidden, ${others.toFixed(1)}% lost; ` +
        (["small", "hindi"] as const)
          .map((f) => `${f}: ${mark(f).names.toFixed(1)}% hidden, ${mark(f).others.toFixed(1)}% lost`)
          .join("; "),
    );
    expect(names).toBeGreaterThanOrEqual(95);
    expect(others).toBeLessThanOrEqual(2);
  });
});
