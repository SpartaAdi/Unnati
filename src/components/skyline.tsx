"use client";

import { animate } from "motion";
import { useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { hourLabel } from "@/lib/day";
import { type Mark, markPoints, type Point, ridgePath, ridgePoints } from "@/lib/ridge";

const BOX = { width: 1000, height: 100, fromMinute: 7 * 60, toMinute: 22 * 60 };

/** Landscape for days without check-ins, so the view is never empty. No marks are drawn on it. */
const HILLS: Mark[][] = [
  [
    { minute: 640, side: "tough" },
    { minute: 850, side: "good" },
    { minute: 1130, side: "tough" },
  ],
  [
    { minute: 600, side: "good" },
    { minute: 800, side: "tough" },
    { minute: 1010, side: "good" },
    { minute: 1200, side: "tough" },
  ],
];

function describe(marks: Mark[]) {
  if (!marks.length) return "No check-ins yet today";
  const list = markPoints(marks, BOX).map((m) => `${m.side} at ${hourLabel(m.minute)}`);
  return `${list.length} check-in${list.length > 1 ? "s" : ""} today: ${list.join(", ")}`;
}

/** `days` is newest first. Today is the front line; the two days before stand behind it. */
export function Skyline({ days, covered, children }: { days: Mark[][]; covered?: boolean; children?: React.ReactNode }) {
  const today = days[0] ?? [];
  const reduced = useReducedMotion();
  const path = useRef<SVGPathElement>(null);
  const shown = useRef<Point[] | null>(null);
  const shape = ridgePath(ridgePoints(today, BOX), BOX);

  useLayoutEffect(() => {
    const target = ridgePoints(today, BOX);
    const start = shown.current;
    shown.current = target;
    if (!start || reduced || ridgePath(start, BOX) === shape) return;
    const draw = (t: number) => {
      const now = target.map((p, i) => ({ x: p.x, y: start[i].y + (p.y - start[i].y) * t }));
      shown.current = now;
      path.current?.setAttribute("d", ridgePath(now, BOX));
    };
    draw(0);
    const run = animate(0, 1, { duration: 0.7, ease: [0.22, 1, 0.36, 1], onUpdate: draw });
    return () => run.stop();
    // The shape says everything about today's marks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, reduced]);

  return (
    <div data-testid="skyline" className="skyline relative overflow-hidden bg-sky">
      <div className="absolute left-[43%] top-[31%] aspect-square h-[21%] -translate-x-1/2 rounded-full bg-sun lg:left-[60%] lg:top-[20%] lg:h-[34%]" />
      {[2, 1].map((back) => (
        <svg
          key={back}
          aria-hidden="true"
          viewBox={`0 0 ${BOX.width} ${BOX.height}`}
          preserveAspectRatio="none"
          className={`absolute inset-x-0 h-[55%] w-full ${back === 2 ? "bottom-[26%] fill-far" : "bottom-[14%] fill-mid"}`}
        >
          <path d={ridgePath(ridgePoints(days[back]?.length ? days[back] : HILLS[back - 1], BOX), BOX)} />
        </svg>
      ))}
      <div className="absolute inset-x-0 bottom-[10%] h-[16%] bg-mid" />
      <div role="img" aria-label={covered ? "Covered" : describe(today)} className="absolute inset-x-0 -bottom-[7%] h-[55%]">
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${BOX.width} ${BOX.height}`}
          preserveAspectRatio="none"
          className="size-full fill-ground"
        >
          <path ref={path} data-testid="ridge-today" d={shape} />
        </svg>
        {markPoints(today, BOX).map((m, i) => (
          <span
            key={i}
            data-testid="mark"
            style={{ left: `${m.x / 10}%`, top: `${m.y}%`, animation: "mark-in 400ms 300ms backwards" }}
            className={`absolute size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-ground ${m.side === "good" ? "bg-good" : "bg-tough"}`}
          />
        ))}
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}
