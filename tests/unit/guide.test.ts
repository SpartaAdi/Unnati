import { describe, expect, it } from "vitest";
import { soundsUnsafe } from "@/lib/coach/safety";
import { ANSWERS, find, GUIDE } from "@/lib/guide";

const first = (asked: string) => find(asked)[0]?.id;

describe("the guide on this device", () => {
  it("finds the answer, however he asks", () => {
    const asked: [string, string][] = [
      ["How do I change the time of my reminders?", "reminder-times"],
      ["notification not coming", "reminder-missing"],
      ["fewer check-ins", "reminder-times"],
      ["remove a check-in", "reminder-times"],
      ["delete a reminder", "reminder-times"],
      ["reminders on my iPhone", "reminder-iphone"],
      ["what does claude read", "who-reads"],
      ["what goes to google", "who-reads"],
      ["stop gemini", "who"],
      ["switch to gemini", "who"],
      ["use claude", "who"],
      ["how much credit is left", "credit"],
      ["what does claude cost", "credit"],
      ["credit used up", "credit"],
      ["bring gemini up to speed", "speed"],
      ["tell claude about myself", "speed"],
      ["how do my levels work", "levels"],
      ["level up", "levels"],
      ["set my level myself", "levels"],
      ["points", "days"],
      ["do I lose my streak", "days"],
      ["what is my personality type", "personality"],
      ["twenty statements", "personality"],
      ["small version", "small"],
      ["no time for it today", "small"],
      ["weekly review", "sunday"],
      ["sunday", "sunday"],
      ["my weeks", "sunday"],
      ["before I send a message", "message"],
      ["how does it sound", "message"],
      ["wispr", "dictate"],
      ["can I speak in Hindi", "dictate"],
      ["delete an entry", "delete"],
      ["does it work without internet", "offline"],
      ["wins", "win"],
      ["import my journal", "journal"],
      ["paste a page from the journal app", "journal"],
      ["upload my diary", "journal"],
      ["how do I become more confident", "fears"],
      ["what will go wrong", "fears"],
      ["afraid to speak", "fears"],
      ["dark mode", "look"],
      ["export my data", "export"],
      ["what drives me", "profile"],
      ["what happens after 30 days", "after-30"],
      ["is my health improving", "areas"],
      ["score my career and money", "areas"],
      ["hrcm", "areas"],
      ["change my focus", "focus"],
      ["my one thing for today", "focus"],
      ["morning read", "focus"],
      ["what is the morning card based on", "focus"],
      ["how am I changing", "changing"],
      ["my profile over time", "changing"],
      ["meeting", "moment"],
      ["hide the screen", "eye"],
      ["what is let it go", "choices"],
      ["change time zone", "time-zone"],
      ["sign out", "sign-out"],
      ["help me reply to an email", "message"],
      ["add my own feeling", "own-feeling"],
      ["can I add more options", "own-feeling"],
      ["plus sign for emotions", "own-feeling"],
    ];
    for (const [words, id] of asked) expect(first(words), words).toBe(id);
  });

  it("finds nothing for nothing, and never more than three", () => {
    for (const words of ["", "  ", "?", "the", "how do I", "xylophone"]) expect(find(words), words).toEqual([]);
    for (const { ask } of ANSWERS) expect(find(ask).length).toBeLessThanOrEqual(3);
  });

  it("finds each answer by its own question", () => {
    for (const { id, ask } of ANSWERS) expect(first(ask), ask).toBe(id);
  });

  it("is short, plain and safe to read", () => {
    const all = [...ANSWERS.flatMap((a) => [a.ask, a.answer]), ...Object.values(GUIDE).flat()];
    for (const text of all) {
      expect(text.length, text).toBeLessThanOrEqual(220);
      expect(text).not.toMatch(/[—–*#`]/);
      expect(soundsUnsafe(text), text).toBe(false);
    }
    expect(new Set(ANSWERS.map((a) => a.id)).size).toBe(ANSWERS.length);
    for (const lines of Object.values(GUIDE)) expect(lines).toHaveLength(3);
  });
});
