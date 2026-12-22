import { describe, expect, it } from "vitest";
import { type Mark, markPoints, ridgePath, ridgePoints } from "@/lib/ridge";

const box = { width: 1000, height: 100, fromMinute: 420, toMinute: 1320 };
const cases: Record<string, Mark[]> = {
  "no marks": [],
  "a normal day": [
    { minute: 600, side: "good" },
    { minute: 840, side: "tough" },
    { minute: 1080, side: "good" },
  ],
  "two at the same minute": [
    { minute: 840, side: "good" },
    { minute: 840, side: "tough" },
  ],
  "before waking and after bed": [
    { minute: 10, side: "tough" },
    { minute: 1439, side: "good" },
  ],
  "out of order": [
    { minute: 1080, side: "good" },
    { minute: 600, side: "tough" },
  ],
  "sixty marks": Array.from({ length: 60 }, (_, i) => ({ minute: 1300, side: i % 2 ? "good" : "tough" }) as Mark),
};

describe.each(Object.entries(cases))("%s", (_name, marks) => {
  const points = ridgePoints(marks, box);
  it("draws one line from edge to edge, inside the box", () => {
    expect(points[0].x).toBe(0);
    expect(points.at(-1)!.x).toBe(box.width);
    points.forEach((p, i) => {
      if (i) expect(p.x).toBeGreaterThan(points[i - 1].x);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(box.height);
    });
    expect(ridgePath(points, box)).toMatch(/^M[-\d., L]+Z$/);
  });
  it("puts every mark on the line, good above and tough below", () => {
    const placed = markPoints(marks, box);
    expect(placed).toHaveLength(marks.length);
    for (const m of placed) {
      if (m.side === "good") expect(m.y).toBeLessThan(50);
      else expect(m.y).toBeGreaterThan(50);
      expect(m.x).toBeGreaterThan(0);
      expect(m.x).toBeLessThan(box.width);
      if (marks.length > 10) continue; // closer together than the drawn steps
      const near = points.reduce((a, b) => (Math.abs(b.x - m.x) < Math.abs(a.x - m.x) ? b : a));
      expect(Math.abs(near.y - m.y)).toBeLessThan(6);
    }
  });
});

it("is level when nothing has been logged", () => {
  expect(new Set(ridgePoints([], box).map((p) => p.y))).toEqual(new Set([50]));
});

it("keeps the same number of points, so one day can move into the next", () => {
  const counts = Object.values(cases).map((m) => ridgePoints(m, box).length);
  expect(new Set(counts).size).toBe(1);
});
