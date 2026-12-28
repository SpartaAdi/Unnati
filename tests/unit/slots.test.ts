import { describe, expect, it } from "vitest";
import { clockLabel } from "@/lib/day";
import { DEFAULT_TIMES, savedTimes, sinceQuestion, slotTimes, type Times, timesProblem, withOneMore } from "@/lib/reminders/slots";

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
    expect(savedTimes(slotTimes(saved))).toEqual(saved);
  });
  it("can be fewer: a check-in he removed leaves its place empty", () => {
    const saved = ["", "14:00", "", "21:00"];
    expect(slotTimes(saved)).toEqual([null, 840, null, 1260]);
    expect(savedTimes(slotTimes(saved))).toEqual(saved);
    expect(slotTimes(["", "", "", "21:30"])).toEqual([null, null, null, 1290]);
  });
  it("always have an evening, because Today closes the day then", () => {
    expect(slotTimes(["10:00", "14:00", "18:00", ""])).toEqual(DEFAULT_TIMES);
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
  expect(problem(600, NaN, 1080, 1260)).toBe("Fill in every time.");
  // Around one he removed, the others are neighbours.
  expect(problem(600, null, 660, 1260)).toBeNull();
  expect(problem(600, null, 640, 1260)).toBe("Keep them in order, at least an hour apart.");
  expect(problem(null, null, null, 1260)).toBeNull();
});

describe("a check-in he adds again", () => {
  it("comes back at its usual time", () => {
    expect(withOneMore([null, 840, 1080, 1260])).toEqual(DEFAULT_TIMES);
    expect(withOneMore([600, null, null, 1260])).toEqual([600, 840, null, 1260]);
    expect(withOneMore([null, null, null, 1260])).toEqual([600, null, null, 1260]);
  });
  it("stands in the middle when that time is taken", () => {
    expect(withOneMore([600, null, 840, 1260])).toEqual([600, 720, 840, 1260]);
    expect(withOneMore([null, 600, 840, 1260])).toEqual([420, 600, 840, 1260]);
    expect(withOneMore([605, null, 725, 1260])).toEqual([605, 665, 725, 1260]);
  });
  it("takes the next place when there is no room in the first", () => {
    expect(withOneMore([null, 330, null, 1260])).toEqual([null, 330, 1080, 1260]);
  });
  it("is not there without room, or when none is missing", () => {
    expect(withOneMore([600, null, 700, 1260])).toBeNull();
    expect(withOneMore(DEFAULT_TIMES)).toBeNull();
  });
  it("never makes times that can't be saved", () => {
    const some = [null, 300, 400, 600, 840, 1080, 1200, 1300];
    for (const a of some) for (const b of some) for (const c of some) for (const evening of [540, 1260, 1425]) {
      const times: Times = [a, b, c, evening];
      if (timesProblem(times)) continue;
      const more = withOneMore(times);
      if (more) expect([more, timesProblem(more)]).toEqual([more, null]);
    }
  });
});

describe("since when it asks", () => {
  const now = new Date("2026-12-27T18:00:00+05:30");
  const since = (last: string | null, at = now, timeZone = "Asia/Kolkata") => sinceQuestion(last ? new Date(last) : null, at, timeZone);
  it("names the time of his last entry, and the day unless it is today", () => {
    expect(since("2026-12-27T10:05:00+05:30")).toBe("How have you been since 10:05 am today?");
    expect(since("2026-12-27T00:30:00+05:30")).toBe("How have you been since 12:30 am today?");
    expect(since("2026-12-26T21:10:00+05:30")).toBe("How have you been since 9:10 pm yesterday?");
    expect(since("2026-12-25T16:10:00+05:30")).toBe("How have you been since 4:10 pm on Friday 25 December?");
    expect(since("2026-12-24T08:00:00+05:30")).toBe("How have you been since 8:00 am on Thursday 24 December?");
  });
  it("names no date after more than three days: that would sound like a reproach", () => {
    expect(since("2026-12-23T23:59:00+05:30")).toBe("How have you been lately?");
    expect(since("2026-11-02T10:00:00+05:30")).toBe("How have you been lately?");
  });
  it("asks about today before his first entry", () => {
    expect(since(null)).toBe("How is it going so far?");
  });
  it("goes by the day where he is, not by the device's or UTC", () => {
    const night = new Date("2026-12-27T02:00:00+05:30");
    expect(since("2026-12-26T23:00:00+05:30", night)).toBe("How have you been since 11:00 pm yesterday?");
    expect(since("2026-12-26T23:00:00+05:30", night, "America/New_York")).toBe("How have you been since 12:30 pm today?");
  });
  it("a clock that runs ahead on the other device is still today", () => {
    expect(since("2026-12-27T18:04:00+05:30")).toBe("How have you been since 6:04 pm today?");
  });
});

it("writes a time the way people say it", () => {
  expect([600, 870, 0, 720, 1265].map(clockLabel)).toEqual(["10 am", "2:30 pm", "12 am", "12 pm", "9:05 pm"]);
});
