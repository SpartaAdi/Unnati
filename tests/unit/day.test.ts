import { describe, expect, it } from "vitest";
import { addDays, dayAndHour, isTimeZone, localDate, localMinutes, endOf, monthsLabel } from "@/lib/day";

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

it("knows the last moment of a day where he is, also when the clocks change", () => {
  expect(endOf("2026-12-20", "Asia/Kolkata").toISOString()).toBe("2026-12-20T18:29:59.999Z");
  expect(endOf("2026-12-20", "UTC").toISOString()).toBe("2026-12-20T23:59:59.999Z");
  for (const zone of ["Asia/Kolkata", "America/New_York", "Pacific/Auckland"])
    for (const day of ["2026-03-07", "2026-03-08", "2026-04-04", "2026-04-05", "2026-09-26", "2026-09-27", "2026-10-31", "2026-11-01"]) {
      expect(localDate(endOf(day, zone), zone), `${zone} ${day}`).toBe(day);
      expect(localDate(new Date(endOf(day, zone).getTime() + 1), zone), `${zone} ${day}`).toBe(addDays(day, 1));
    }
});

it("names the months in which something was true", () => {
  expect(monthsLabel("2026-12-01", "2026-12-28")).toBe("December 2026");
  expect(monthsLabel("2026-11-20", "2026-12-28")).toBe("November to December 2026");
  expect(monthsLabel("2026-11-20", "2027-01-03")).toBe("November 2026 to January 2027");
});
