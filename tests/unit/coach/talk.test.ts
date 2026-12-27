import { describe, expect, it } from "vitest";
import { ABOUT, fixedQuestions, MOST_QUESTIONS, pieces, setAside, talkNow, told, unread } from "@/lib/coach/talk";
import { check, settings, talk } from "./make";

const asked = (n: number, answer: string | null, more = {}) => talk({ kind: "first", n, question: `Question ${n}?`, answer, ...more });

describe("where the talk stands", () => {
  it("has not begun", () => {
    expect(talkNow([], undefined)).toEqual({ asked: 0, open: [], begun: false, over: false });
  });
  it("goes on with the questions that are still open, in their order", () => {
    const rows = [asked(5, null), asked(4, null), asked(1, "I teach"), asked(2, "")];
    const now = talkNow([...rows, talk({ kind: "more", answer: "One more thing" })], settings());
    expect(now).toMatchObject({ asked: 5, begun: true, over: false });
    expect(now.open.map((r) => r.n)).toEqual([4, 5]);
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
      asked(2, "", at("10:00")),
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
  it("keeps words about danger here, unless they are about something long over", () => {
    const words = "I wanted to end my life";
    expect(told([asked(1, words)]).list).toEqual([]);
    expect(told([asked(1, words, { past: true })]).list).toHaveLength(1);
  });
});

describe("when hard words turn up", () => {
  const at = (time: string) => `2026-12-28T${time}:00.000Z`;
  it("the AI meant the answers of the last page, also on a device whose clock runs ahead", () => {
    const rows = [
      asked(1, "Early", { created_at: at("10:00"), updated_at: at("10:20") }),
      // The database sets an edit that lies in its future back to now.
      asked(2, "Late", { created_at: at("10:30"), updated_at: at("10:25") }),
      asked(3, "", { created_at: at("10:30") }),
      asked(4, "Long over", { created_at: at("10:30"), past: true }),
      talk({ kind: "more", answer: "More", created_at: at("10:40") }),
    ];
    expect(unread(rows).map((r) => r.n)).toEqual([2]);
    expect(unread([])).toEqual([]);
  });
  it("they wait for his word on that day only, while the question is still open", () => {
    const words = (n: number | undefined, fields = {}) => check({ is_private: true, created_at: at("10:00"), ...fields }, { talk: n });
    const rows = [asked(1, null), asked(2, "Answered since")];
    const found = (checks: ReturnType<typeof check>[], time = "12:00") => setAside(checks, rows, new Date(at(time)), "Asia/Kolkata").map((c) => c.review?.talk);
    expect(found([words(1), words(2), words(0), words(undefined), words(1, { is_private: false })])).toEqual([1, 0]);
    // 4 am in India is 22:30 the evening before in UTC.
    expect(found([words(1)], "22:20")).toEqual([1]);
    expect(found([words(1)], "22:40")).toEqual([]);
  });
  it("a long text is kept whole, in pieces that fit", () => {
    expect(pieces("नमस्ते 👋 hello", 5).join("")).toBe("नमस्ते 👋 hello");
    expect(pieces("abcdef", 4)).toEqual(["abcd", "ef"]);
    expect(pieces("👋👋👋", 2)).toEqual(["👋👋", "👋"]);
  });
});
