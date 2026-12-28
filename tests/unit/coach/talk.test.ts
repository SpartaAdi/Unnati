import { describe, expect, it } from "vitest";
import { ABOUT, fixedQuestions, MOST_QUESTIONS, pieces, setAside, suspects, talkNow, told } from "@/lib/coach/talk";
import { check, settings, talk } from "./make";

const asked = (n: number, answer: string | null, more = {}) => talk({ kind: "first", n, question: `Question ${n}?`, answer, ...more });

describe("where the talk stands", () => {
  it("has not begun", () => {
    expect(talkNow([], undefined)).toEqual({ asked: 0, open: [], begun: false, over: false });
  });
  it("goes on with the questions that are still open, in their order", () => {
    const rows = [asked(5, null), asked(4, null), asked(1, "I teach"), asked(2, null, { skipped: true })];
    const now = talkNow([...rows, talk({ kind: "more", answer: "One more thing" })], settings());
    expect(now).toMatchObject({ asked: 5, begun: true, over: false });
    expect(now.open.map((r) => r.n)).toEqual([4, 5]);
  });
  it("left out on one device and answered on the other is answered", () => {
    const both = asked(1, "I teach", { skipped: true });
    expect(talkNow([both], undefined).open).toEqual([]);
    expect(told([both]).list).toHaveLength(1);
  });
  it("two pages made apart are one page: what he answered counts, else the first one made", () => {
    const at = (time: string) => ({ created_at: `2026-12-28T${time}:00.000Z` });
    const mac = [asked(1, "I teach", at("10:05")), asked(2, null, at("10:05"))];
    const phone = [asked(1, null, { question: "From the phone?", ...at("10:00") }), asked(2, null, { question: "Also from the phone?", ...at("10:00") })];
    expect(talkNow([...mac, ...phone], undefined)).toMatchObject({ asked: 2, open: [phone[1]] });
  });
  it("is over once he has said so, or after twelve", () => {
    expect(talkNow([asked(1, "a")], settings({ onboarded_at: "2026-12-28T10:00:00Z" })).over).toBe(true);
    const all = Array.from({ length: MOST_QUESTIONS }, (_, i) => asked(i + 1, "a"));
    expect(talkNow(all, settings()).over).toBe(true);
    expect(talkNow([...all.slice(1), asked(1, null)], settings()).over).toBe(false);
  });
  it("a Sunday or a longer text is not part of it", () => {
    expect(talkNow([talk({ kind: "sunday", n: 1, answer: null }), talk({ kind: "more", answer: "x" })], undefined).begun).toBe(false);
  });
});

describe("without an AI", () => {
  it("asks ten questions, two at a time, about home, body, people and work", () => {
    const all: string[] = [];
    for (let page = 0; page < 5; page++) all.push(...fixedQuestions(all));
    expect(new Set(all).size).toBe(ABOUT);
    expect(fixedQuestions(all)).toEqual([]);
    expect(fixedQuestions(["What takes most of your energy?"])).toEqual([
      "What does a normal day look like now, from waking up to sleep?",
      "Who matters most to you, and how is it between you?",
    ]);
  });
});

describe("what he told", () => {
  it("is every answer in the order he gave it, without what he left out", () => {
    const at = (time: string) => ({ created_at: `2026-12-28T${time}:00.000Z` });
    const rows = [
      talk({ kind: "more", question: "More about you", answer: "I also sing", ...at("12:00") }),
      asked(2, null, { skipped: true, ...at("10:00") }),
      asked(3, null, at("10:00")),
      asked(1, "I teach", at("10:00")),
      asked(4, "It was long ago", { past: true, ...at("11:00") }),
    ];
    const { list, read } = told(rows);
    expect(list).toEqual([
      { question: "Question 1?", answer: "I teach" },
      { question: "Question 4?", answer: "It was long ago", past: true },
      { question: "More about you", answer: "I also sing" },
    ]);
    expect(read).toEqual([rows[3].id, rows[4].id, rows[0].id]);
  });
  it("lets the oldest go first when there is too much for one request", () => {
    const rows = [1, 2, 3].map((n) => asked(n, "x".repeat(400), { created_at: `2026-12-2${n}T10:00:00.000Z` }));
    expect(told(rows, 900).read).toEqual([rows[1].id, rows[2].id]);
  });
  it("a year of Sundays never pushes out what he told first, nor gets too many for one request", () => {
    const first = [1, 2, 3].map((n) => asked(n, "x".repeat(300), { created_at: `2026-12-2${n}T10:00:00.000Z` }));
    const sundays = (n: number, long: number) =>
      Array.from({ length: n }, (_, i) => talk({ kind: "sunday", n: 1, answer: "y".repeat(long), created_at: new Date(Date.UTC(2027, 0, 3 + i)).toISOString() }));
    const long = sundays(100, 2_000);
    const { read } = told([...long, ...first]);
    expect(read.slice(0, 3)).toEqual(first.map((r) => r.id));
    // The newest Sundays have a room of their own.
    expect(read.at(-1)).toBe(long.at(-1)!.id);
    expect(read.length).toBeGreaterThan(10);
    expect(read.length).toBeLessThan(40);
    const many = told([...sundays(400, 5), ...first]);
    expect(many.list.length).toBeLessThanOrEqual(300);
    expect(many.read.slice(0, 3)).toEqual(first.map((r) => r.id));
  });
  it("keeps words about danger here, unless they are about something long over", () => {
    const words = "I wanted to end my life";
    expect(told([asked(1, words)]).list).toEqual([]);
    expect(told([asked(1, words, { past: true })]).list).toHaveLength(1);
  });
});

describe("when hard words turn up", () => {
  const at = (time: string) => `2026-12-28T${time}:00.000Z`;
  it("the AI meant what it read for the first time, not what it has read before", () => {
    const rows = [
      asked(1, "Read before", { seen: true }),
      asked(2, "New"),
      asked(3, null),
      asked(4, "Long over", { past: true }),
      talk({ kind: "more", answer: "New too" }),
      asked(5, "It came after that request"),
    ];
    const went = rows.slice(0, 5).map((r) => r.id);
    expect(suspects(rows, went)).toEqual([rows[1], rows[4]]);
  });
  it("they wait for his word on that day only, while the question is still open", () => {
    const rows = [asked(1, null), asked(2, "Answered since"), talk({ kind: "more", answer: null })];
    const words = (id: string | undefined, fields = {}) => check({ is_private: true, created_at: at("10:00"), ...fields }, { talk: id });
    const found = (checks: ReturnType<typeof check>[], time = "12:00") => setAside(checks, rows, new Date(at(time)), "Asia/Kolkata").map((c) => c.review?.talk);
    const [one, two, more] = rows.map((r) => r.id);
    expect(found([words(one), words(two), words(more), words("about"), words(undefined), words(one, { is_private: false })])).toEqual([one, more, "about"]);
    // 4 am in India is 22:30 the evening before in UTC.
    expect(found([words(one)], "22:20")).toEqual([one]);
    expect(found([words(one)], "22:40")).toEqual([]);
  });
  it("a long text is kept whole, in pieces that fit", () => {
    expect(pieces("नमस्ते 👋 hello", 5).join("")).toBe("नमस्ते 👋 hello");
    expect(pieces("abcdef", 4)).toEqual(["abcd", "ef"]);
    expect(pieces("👋👋👋", 2)).toEqual(["👋👋", "👋"]);
  });
});
