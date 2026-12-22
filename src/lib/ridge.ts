/** The skyline's shape: good moments rise, tough ones dip, and the line passes through each. */
export type Mark = { minute: number; side: "good" | "tough" };
export type Point = { x: number; y: number };
export type RidgeBox = { width: number; height: number; fromMinute: number; toMinute: number };

const LEVEL = 0.5;
const HEIGHT = { good: 0.28, tough: 0.66 };
const STEPS = 96;
const EDGE = 0.03;

/** Where each mark sits, in time order. Marks close in time are nudged apart so both show. */
export function markPoints(marks: Mark[], box: RidgeBox): (Mark & Point)[] {
  const sorted = [...marks].sort((a, b) => a.minute - b.minute);
  const min = EDGE * box.width;
  const max = box.width - min;
  const gap = Math.min(min, (max - min) / Math.max(1, sorted.length - 1));
  const xs = sorted.map((m) => {
    const x = ((m.minute - box.fromMinute) / (box.toMinute - box.fromMinute)) * box.width;
    return Math.min(max, Math.max(min, x));
  });
  for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap);
  for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], i === xs.length - 1 ? max : xs[i + 1] - gap);
  return sorted.map((m, i) => ({ ...m, x: xs[i], y: HEIGHT[m.side] * box.height }));
}

/** Evenly spaced points on a monotone cubic, which never overshoots a mark. */
export function ridgePoints(marks: Mark[], box: RidgeBox): Point[] {
  const level = LEVEL * box.height;
  const knots: Point[] = [{ x: 0, y: level }, ...markPoints(marks, box), { x: box.width, y: level }];
  const slopes = knots.slice(1).map((k, i) => (k.y - knots[i].y) / (k.x - knots[i].x));
  const tangents = knots.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined || after === undefined || before * after <= 0) return 0;
    return (2 * before * after) / (before + after);
  });

  let k = 0;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = (box.width * i) / STEPS;
    while (k < knots.length - 2 && x > knots[k + 1].x) k++;
    const [a, b] = [knots[k], knots[k + 1]];
    const w = b.x - a.x;
    const t = (x - a.x) / w;
    const y =
      a.y +
      t * t * (3 - 2 * t) * (b.y - a.y) +
      t * (1 - t) ** 2 * w * tangents[k] +
      t * t * (t - 1) * w * tangents[k + 1];
    return { x, y };
  });
}

/** The line, closed along the bottom of the box so it can be filled. */
export function ridgePath(points: Point[], box: Pick<RidgeBox, "width" | "height">): string {
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(2)}`).join("L");
  return `M${line}L${box.width},${box.height}L0,${box.height}Z`;
}
