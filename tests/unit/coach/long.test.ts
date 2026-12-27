import { describe, expect, it } from "vitest";
import { ROOM_ABOUT_HIM } from "@/components/ui/long-text";
import { readAsk } from "@/lib/coach/asks";
import { read } from "@/lib/coach/read";
import { soundsUnsafe } from "@/lib/coach/safety";
import { inputFor } from "@/lib/server/instructions";
import { ASKS } from "./ask-samples";

const SAID = {
  english: "Today Rahul from Acme cut me off in the review and I kept quiet, then I sent 3 mails to priya@brightwave.example about the 45,000 rupees. ",
  hindi: "आज मीटिंग में राहुल ने मुझे बीच में रोक दिया और मैं चुप रहा, अब भी वही बात मन में चल रही है। ",
  "without a full stop": "aaj Neha ne phir se wahi baat boli aur main chup raha ",
  "without a space": "a.b-c_d1",
};
const ROOM = 15_000;
/** Another text each time, because the last one is remembered. */
const long = (unit: string, n: number, room = ROOM) => `${n} ${unit.repeat(Math.ceil(room / unit.length))}`.slice(0, room);
/** The best of three, so that a busy computer does not decide. */
const took = (work: (n: number) => unknown) =>
  Math.min(
    ...[1, 2, 3].map((n) => {
      const start = performance.now();
      work(n);
      return performance.now() - start;
    }),
  );

/** He speaks for minutes. The page must not stand still while the app reads that. Each limit leaves room for a slow phone. */
describe.each(Object.entries(SAID))("15,000 characters, %s", (_, unit) => {
  it("the safety check", () => expect(took((n) => soundsUnsafe(long(unit, n)))).toBeLessThan(100));
  it("reading what it is about", () => expect(took((n) => read(long(unit, n)))).toBeLessThan(400));
  it("checking two weeks of them on the server", () => {
    const lines = (n: number) => Array.from({ length: 8 }, () => ({ ...ASKS.evening.lines[0], text: long(unit, n) }));
    expect(took((n) => readAsk({ ...ASKS.evening, lines: lines(n) }))).toBeLessThan(1_500);
  });
});

describe.each(Object.entries(SAID))("the longest text about himself, %s", (_, unit) => {
  it("goes along whole with every entry", () => {
    const about = long(unit, 0, ROOM_ABOUT_HIM).trim();
    expect(about.length).toBeGreaterThan(39_990);
    for (const ask of [ASKS.tough, ASKS.good, ASKS.evening, ASKS.week, ASKS.speed]) {
      const read = readAsk({ ...ask, known: { ...ask.known, about } });
      expect(read && inputFor(read)).toContain(about);
    }
  });
  it("the safety check", () => expect(took((n) => soundsUnsafe(long(unit, n, ROOM_ABOUT_HIM)))).toBeLessThan(300));
});
