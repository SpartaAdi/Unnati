import { describe, expect, it } from "vitest";
import { bestFirst, choiceOrder, likeliest, stepOrder, tomorrow, topPatterns, whatHelps, planFor } from "@/lib/coach/tally";
import { check, good, situation, win } from "./make";

const TODAY = "2026-12-21";

describe("what helps", () => {
  it("puts what worked first, untried next and what failed last", () => {
    const tries = [
      { option: "b", helped: false },
      { option: "c", helped: true },
    ];
    expect(bestFirst(["a", "b", "c"], tries)).toEqual(["c", "a", "b"]);
    expect(bestFirst(["a", "b"], [])).toEqual(["a", "b"]);
  });

  it("trusts four out of five over one out of one", () => {
    const five = [1, 1, 1, 1, 0].map((n) => ({ option: "a", helped: !!n }));
    expect(bestFirst(["b", "a"], [...five, { option: "b", helped: true }])).toEqual(["a", "b"]);
  });

  it("ranks steps by how they felt, and ignores ones without an answer", () => {
    const checks = [check({}, { step: "face", lighter: false }), check({}, { step: "move", lighter: true }), check({}, { step: "breath" })];
    expect(stepOrder(checks)).toEqual(["move", "breath", "name", "thanks", "face"]);
    expect(whatHelps(checks)).toEqual([
      { step: "move", helped: 1, tried: 1 },
      { step: "face", helped: 0, tried: 1 },
    ]);
  });

  it("starts with the playbook's way out, then follows what gets things closed", () => {
    expect(choiceOrder("replaying", [], [])).toEqual(["let_go", "say", "do"]);
    const mood = check({ id: "m" }, { pattern: "replaying" });
    const closed = situation({ mood_check_id: "m", choice: "say", status: "closed", closed_at: `${TODAY}T10:00:00Z` });
    const stuck = situation({ mood_check_id: "m", choice: "let_go", local_date: "2026-12-10" });
    expect(choiceOrder("replaying", [closed, stuck], [mood])[0]).toBe("say");
    // Another kind of situation does not count.
    expect(choiceOrder("unfair", [closed, stuck], [mood])).toEqual(["say", "do", "let_go"]);
  });
});

describe("what keeps coming up", () => {
  it("weighs a strong entry today above two light ones from ten days ago", () => {
    const old = () => check({ local_date: "2026-12-11" }, { pattern: "unfair", strength: 1 });
    const top = topPatterns([old(), old(), check({}, { pattern: "unheard", strength: 3, place: "work" })], TODAY);
    expect(top.map((t) => [t.pattern, t.count, t.place])).toEqual([
      ["unheard", 1, "work"],
      ["unfair", 2, null],
    ]);
  });

  it("yesterday outweighs a bad day last week, however much he wrote then", () => {
    const lastWeek = [1, 2, 3, 4, 5].map(() => check({ local_date: "2026-12-14" }, { pattern: "held_back" }));
    expect(topPatterns([...lastWeek, check({ local_date: "2026-12-20" }, { pattern: "worried" })], TODAY)[0].pattern).toBe("worried");
  });

  it("the same thing three days in a row outweighs one new thing today", () => {
    const days = ["2026-12-20", "2026-12-19", "2026-12-18"].map((local_date) => check({ local_date }, { pattern: "unheard" }));
    expect(topPatterns([...days, check({}, { pattern: "worried" })], TODAY)[0].pattern).toBe("unheard");
  });

  it("with one entry a day, the last two days make up more than half", () => {
    const weigh = (days: number[]) =>
      days.reduce((sum, back) => {
        const local_date = new Date(Date.parse(TODAY) - back * 86_400_000).toISOString().slice(0, 10);
        return sum + topPatterns([check({ local_date }, { pattern: "unheard" })], TODAY)[0].weight;
      }, 0);
    const all = Array.from({ length: 14 }, (_, back) => back);
    expect(weigh([0, 1]) / weigh(all)).toBeGreaterThan(0.5);
    expect(weigh([13]) / weigh(all)).toBeGreaterThan(0);
    expect(weigh([13]) / weigh(all)).toBeLessThan(0.01);
  });

  it("leaves out private entries and anything older than the window", () => {
    expect(
      topPatterns(
        [check({ is_private: true }, { pattern: "unfair" }), check({ local_date: "2026-12-01" }, { pattern: "unfair" })],
        TODAY,
      ),
    ).toEqual([]);
  });

  it("counts how often it was handled, without adding weight", () => {
    const [first] = topPatterns([check({}, { pattern: "unfair" }), check({ side: "good" }, { pattern: "unfair" })], TODAY);
    expect(first).toMatchObject({ count: 2, handled: 1 });
    expect(first.weight).toBe(2);
  });
});

describe("tomorrow's card", () => {
  it("goes by the evening before, whatever is written on its own day", () => {
    const before = [check({ local_date: "2026-12-20" }, { pattern: "replaying" })];
    const later = [1, 2, 3].map(() => check({ local_date: "2026-12-21" }, { pattern: "too_much", strength: 3 }));
    const input = { ...none, today: "2026-12-20" };
    const card = tomorrow({ ...input, checks: before });
    expect(
      tomorrow({
        ...input,
        checks: [...before, ...later],
        goodThings: [good({ local_date: "2026-12-21", note: "Lunch today" })],
        wins: [win({ local_date: "2026-12-21", note: "A win today" })],
      }),
    ).toEqual(card);
  });

  it("never brings back words that sound unsafe", () => {
    const unsafe = "Nothing. I want to kill myself.";
    expect(tomorrow({ ...none, goodThings: [good({ note: "Tea with my wife" }), good({ note: unsafe })] }).remember).toBe(
      "Tea with my wife",
    );
    expect(JSON.stringify(tomorrow({ ...none, goodThings: [good({ note: unsafe })] }))).not.toContain("kill");
  });

  const none = { checks: [], situations: [], wins: [], goodThings: [], sprint: null, today: TODAY };

  it("comes from the pattern that weighs most", () => {
    const card = tomorrow({ ...none, checks: [check({}, { pattern: "unheard" })] });
    expect(card).toEqual({
      feel: "Grounded",
      watch_emotion: "Frustrated",
      watch_how: "Unclench your jaw. Drop your shoulders. Breathe out slowly.",
      remember: "My job is to be clear. They can decide.",
    });
  });

  it("reminds him of a win against the same thing, else of a good thing", () => {
    const mood = check({ id: "m" }, { pattern: "unheard" });
    const s = situation({ id: "s", mood_check_id: "m" });
    const input = { ...none, checks: [mood], situations: [s], goodThings: [good()] };
    expect(tomorrow(input).remember).toBe("Tea with my wife");
    expect(tomorrow({ ...input, wins: [win({ situation_id: "s" }), win({ note: "Another" })] }).remember).toBe("I spoke up");
  });

  it("brings the truer thought of his plan for the same thing, instead of the playbook's", () => {
    const sprint = {
      feeling_shifts: [{ from: "calm", to: "", how: "", pattern: "worried" as const }, { from: "speak_up", to: "", how: "", pattern: "unheard" as const }],
      belief_shifts: [{ from: "", to: "Not this one." }, { from: "They ignore me.", to: "Quiet is not the same as no." }],
    };
    const input = { ...none, checks: [check({}, { pattern: "unheard" })], sprint };
    expect(tomorrow(input).remember).toBe("Quiet is not the same as no.");
    expect(tomorrow({ ...input, goodThings: [good()] }).remember).toBe("Tea with my wife");
  });

  it("falls back to his plan, then to something light", () => {
    const sprint = { feeling_shifts: [{ from: "worried", to: "Calm", how: "If I worry, I do one thing." }] };
    expect(tomorrow({ ...none, sprint })).toMatchObject({ feel: "Calm", watch_emotion: "Anxious" });
    expect(tomorrow(none)).toMatchObject({ feel: "Calm", remember: "One calm sentence is enough." });
  });

  it("keeps a long good thing short", () => {
    const card = tomorrow({ ...none, goodThings: [good({ note: "a ".repeat(400) })] });
    expect(card.remember.length).toBeLessThanOrEqual(141);
  });
});

it("finds the line of his plan by the pattern behind it, also in an old plan", () => {
  const how = "If they cut in, I raise a hand and wait.";
  expect(planFor("unheard", { feeling_shifts: [{ from: "calm", pattern: "unheard", to: "", how }] })).toBe(how);
  expect(planFor("unheard", { feeling_shifts: [{ from: "unheard", to: "Grounded", how }] })).toBe(how);
  expect(planFor("unfair", { feeling_shifts: [{ from: "calm", pattern: "unheard", to: "", how }] })).not.toBe(how);
});

describe("what stays with him, from what he told", () => {
  const read = (text: string) => (text.includes("cut me off") ? "unheard" : text.includes("quiet") ? "held_back" : null);
  it("is what comes up in the most paragraphs", () => {
    expect(likeliest(["Work\n\nHe cut me off.\nI teach maths.", "I stay quiet.\nAgain she cut me off."], read)).toEqual(["unheard", "held_back"]);
    expect(likeliest(["Nothing here"], read)).toEqual([]);
  });
  it("reads no more than fits in a moment", () => {
    let letters = 0;
    likeliest(["x".repeat(40_000), "y".repeat(15_000)], (text) => ((letters += text.length), null));
    expect(letters).toBeLessThanOrEqual(15_000);
  });
});
