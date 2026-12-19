"use client";

import type { CSSProperties } from "react";
import type { HrcmPillarMeta } from "@/lib/onboarding/constants";

interface HrcmSliderProps {
  pillar: HrcmPillarMeta;
  value: number;
  onChange: (value: number) => void;
}

export function HrcmSlider({ pillar, value, onChange }: HrcmSliderProps) {
  const pct = (value / 10) * 100;
  const trackStyle: CSSProperties = {
    background: `linear-gradient(to right, ${pillar.sliderHex} 0%, ${pillar.sliderHex} ${pct}%, var(--surface-muted) ${pct}%, var(--surface-muted) 100%)`,
    ["--slider-color" as string]: pillar.sliderHex,
  };

  return (
    <div className="bento-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-ink">
            {pillar.label}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-ink-secondary">
            {pillar.prompt}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${pillar.accentSoft} ${pillar.accentText}`}
        >
          {value}
          <span className="font-medium opacity-70">/10</span>
        </span>
      </div>

      <div className="mt-4 flex min-h-[44px] items-center">
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={value}
          aria-label={`${pillar.label} score out of 10`}
          onChange={(e) => onChange(Number(e.target.value))}
          style={trackStyle}
          className="anchor-slider"
        />
      </div>

      <div className="flex justify-between text-[10px] font-medium uppercase tracking-wider text-ink-muted">
        <span>Drained</span>
        <span>Steady</span>
        <span>Thriving</span>
      </div>
    </div>
  );
}
