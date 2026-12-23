import { describe, expect, it } from "vitest";
import { clockLabel } from "@/lib/day";
import { checkQuestion, DEFAULT_TIMES, slotTimes, type Times, timesProblem, toClock } from "@/lib/reminders/slots";

describe("his times", () => {
  it("are 10, 2, 6 and 9 until he changes them", () => {
    expect(slotTimes(null)).toEqual([600, 840, 1080, 1260]);
    expect(slotTimes(undefined)).toEqual(DEFAULT_TIMES);
    expect(slotTimes(["09:30", "13:00", "17:00", "22:00"])).toEqual([570, 780, 1020, 1320]);
  });
  it.each([
    [["18:00", "10:00", "14:00", "21:00"]],
    [["10:00", "14:00", "18:00"]],
    [["10:00", "14:00", "18:00", "25:00"]],
    [["10:00", "14:00", "18:00", "21:60"]],
    [["ten", "14:00", "18:00", "21:00"]],
    [["10:00", "10:30", "18:00", "21:00"]],
  ])("fall back to the usual ones when %j is saved", (saved) => {
    expect(slotTimes(saved)).toEqual(DEFAULT_TIMES);
  });
  it("go back to text the same way", () => {
    const saved = ["05:00", "09:05", "17:00", "23:45"];
    expect(slotTimes(saved).map(toClock)).toEqual(saved);
  });
});

it("says what is wrong with a set of times", () => {
  const problem = (...times: Times) => timesProblem(times);
  expect(problem(600, 840, 1080, 1260)).toBeNull();
  expect(problem(300, 360, 420, 1425)).toBeNull();
  expect(problem(600, 640, 1080, 1260)).toBe("Keep them in order, at least an hour apart.");
  expect(problem(600, 840, 1260, 1080)).toBe("Keep them in order, at least an hour apart.");
  expect(problem(240, 840, 1080, 1260)).toBe("Choose times between 5 am and 11:45 pm.");
  expect(problem(600, 840, 1080, 1430)).toBe("Choose times between 5 am and 11:45 pm.");
  expect(problem(600, NaN, 1080, 1260)).toBe("Fill in all four times.");
});

it("asks about the time since the check-in before", () => {
  const times: Times = [600, 870, 1080, 1260];
  expect(checkQuestion(times, 0)).toBe("How is it going so far?");
  expect(checkQuestion(times, 1)).toBe("How has it been since 10?");
  expect(checkQuestion(times, 2)).toBe("How has it been since 2:30?");
});

it("writes a time the way people say it", () => {
  expect([600, 870, 0, 720, 1265].map(clockLabel)).toEqual(["10 am", "2:30 pm", "12 am", "12 pm", "9:05 pm"]);
});
