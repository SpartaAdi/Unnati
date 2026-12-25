import { describe, expect, it } from "vitest";
import { hide } from "@/lib/coach/hide";
import { read } from "@/lib/coach/read";
import { soundsUnsafe } from "@/lib/coach/safety";

const SAID = {
  english: "Today Rahul from Acme cut me off in the review and I kept quiet, then I sent 3 mails to priya@brightwave.example about the 45,000 rupees. ",
  hindi: "आज मीटिंग में राहुल ने मुझे बीच में रोक दिया और मैं चुप रहा, अब भी वही बात मन में चल रही है। ",
  "without a full stop": "aaj Neha ne phir se wahi baat boli aur main chup raha ",
  "without a space": "a.b-c_d1",
};
const long = (unit: string) => unit.repeat(Math.ceil(15_000 / unit.length)).slice(0, 15_000);
const took = (work: () => unknown) => {
  const start = performance.now();
  work();
  return performance.now() - start;
};

/** He speaks for minutes. The page must not stand still while the app reads that. Each limit leaves room for a slow phone. */
describe.each(Object.entries(SAID))("15,000 characters, %s", (_, unit) => {
  const text = long(unit);
  it("the safety check", () => expect(took(() => soundsUnsafe(text))).toBeLessThan(100));
  it("reading what it is about", () => {
    read("warm up");
    expect(took(() => read(text))).toBeLessThan(150);
  });
  it("hiding the names in two weeks of them", () => {
    hide(["Warm up"], []);
    expect(took(() => hide(Array<string>(8).fill(text), ["Meera"]))).toBeLessThan(1_500);
  });
});
