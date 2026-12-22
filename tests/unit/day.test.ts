import { describe, expect, it } from "vitest";
import { addDays, dayAndHour, isTimeZone, localDate, localMinutes } from "@/lib/day";

const INDIA = "Asia/Kolkata";

describe("localDate", () => {
  it("files ten past midnight in India under the new day", () => {
    expect(localDate(new Date("2026-12-22T18:40:00Z"), INDIA)).toBe("2026-12-23");
  });
  it("files one second to midnight in India under the old day", () => {
    expect(localDate(new Date("2026-12-22T18:29:59Z"), INDIA)).toBe("2026-12-22");
  });
  it("follows the given time zone, not the device", () => {
    const at = new Date("2026-12-22T17:00:00Z");
    expect(localDate(at, INDIA)).toBe("2026-12-22");
    expect(localDate(at, "Asia/Singapore")).toBe("2026-12-23");
  });
});

describe("localMinutes", () => {
  it("counts minutes since local midnight", () => {
    expect(localMinutes(new Date("2026-12-22T18:40:00Z"), INDIA)).toBe(10);
    expect(localMinutes(new Date("2026-12-22T18:30:00Z"), INDIA)).toBe(0);
    expect(localMinutes(new Date("2026-12-22T04:30:00Z"), INDIA)).toBe(600);
  });
});

describe("addDays", () => {
  it("crosses months, years, leap days and clock changes", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
  });
});

describe("isTimeZone", () => {
  it("accepts real zones only", () => {
    expect(isTimeZone("Asia/Singapore")).toBe(true);
    expect(isTimeZone("Mars/One")).toBe(false);
    expect(isTimeZone("")).toBe(false);
  });
});

describe("dayAndHour", () => {
  it("names midnight, noon and afternoon", () => {
    expect(dayAndHour(new Date("2026-12-22T18:40:00Z"), INDIA)).toBe("Wednesday, 12 am");
    expect(dayAndHour(new Date("2026-12-22T06:45:00Z"), INDIA)).toBe("Tuesday, 12 pm");
    expect(dayAndHour(new Date("2026-12-22T09:40:00Z"), INDIA)).toBe("Tuesday, 3 pm");
  });
});
