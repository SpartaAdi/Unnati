import { describe, expect, it } from "vitest";
import { coachingPaused, soundsUnsafe } from "@/lib/coach/safety";
import { eveningDate } from "@/lib/day";

describe("soundsUnsafe", () => {
  it.each([
    "I want to kill myself",
    "I don’t want to live anymore",
    "I DON'T WANT TO LIVE",
    "they'd be better off without me",
    "thinking about ending my life",
    "I hurt myself last night",
    "he hits me when he drinks",
    "I'm going to kill him tonight",
    "sometimes I wish I was dead",
    "मैं मरना चाहता हूँ",
    "अब जीना नहीं चाहती",
    "आत्महत्या",
    "खुदकुशी कर लूँ",
    "marna chahta hoon",
    "mar jaana chahti hu",
    "jeena nahi chahta",
    "khudkushi",
    "apni jaan de dunga",
  ])("asks for help: %s", (text) => expect(soundsUnsafe(text)).toBe(true));

  it.each([
    "this deadline is killing me",
    "I could have died of embarrassment",
    "mar gaya yaar, so tired",
    "dead tired",
    "he beat me to the deal",
    "we killed it in the demo",
    "जान निकल गई काम करके",
    "I hit my target",
    "die-hard fan",
    "the deal is dead",
    "I want to live more calmly",
    "",
  ])("leaves alone: %s", (text) => expect(soundsUnsafe(text)).toBe(false));
});

const at = (local: string) => new Date(`${local}:00+05:30`);
const ZONE = "Asia/Kolkata";

it("counts the hours before 4 am as the evening before", () => {
  expect(eveningDate(at("2026-12-22T00:30"), ZONE)).toBe("2026-12-21");
  expect(eveningDate(at("2026-12-22T03:59"), ZONE)).toBe("2026-12-21");
  expect(eveningDate(at("2026-12-22T04:00"), ZONE)).toBe("2026-12-22");
});

it("stops coaching after a private entry, until 4 am", () => {
  const paused = (now: string, is_private = true) =>
    coachingPaused(at(now), ZONE, [{ created_at: at("2026-12-21T23:50").toISOString(), is_private }]);
  expect(paused("2026-12-21T23:55")).toBe(true);
  expect(paused("2026-12-22T00:10")).toBe(true);
  expect(paused("2026-12-22T10:00")).toBe(false);
  expect(paused("2026-12-21T23:55", false)).toBe(false);
});
