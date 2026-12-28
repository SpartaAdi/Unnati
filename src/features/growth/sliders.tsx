"use client";

import { bandLine, PILLAR_KEYS, PILLARS, type Scores } from "@/lib/coach/sprint";

export const LIFE_NOW = "How is life now?";

/** Four numbers from 0 to 10, each with a line that says what it means. */
export function Sliders({ scores, onChange }: { scores: Scores; onChange(scores: Scores): void }) {
  return (
    <div className="flex flex-col gap-7">
      {PILLAR_KEYS.map((key) => (
        <div key={key}>
          <div className="flex items-baseline justify-between">
            <label htmlFor={`score-${key}`} className="font-semibold">
              {PILLARS[key].name}
            </label>
            <span className="text-lg font-semibold tabular-nums">{scores[key]}</span>
          </div>
          <input
            id={`score-${key}`}
            type="range"
            min={0}
            max={10}
            step={1}
            value={scores[key]}
            aria-describedby={`line-${key}`}
            onChange={(event) => onChange({ ...scores, [key]: Number(event.target.value) })}
            className="mt-1 h-11 w-full accent-action"
          />
          <p id={`line-${key}`} className="text-muted">
            {bandLine(key, scores[key])}
          </p>
        </div>
      ))}
    </div>
  );
}
