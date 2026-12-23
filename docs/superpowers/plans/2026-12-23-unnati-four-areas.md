# Unnati: my four areas, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** show how the four areas move from week to week, with one fact beside the score.

**Architecture:** `src/lib/coach/areas.ts` turns the saved rows into a table. `src/features/growth/areas.tsx` shows it. The scoring dialog moves there from `your-week.tsx` and is used by Your week, My four areas and the end of the 30 days.

**Tech Stack:** as before. No new package, no migration.

**Spec:** `docs/superpowers/specs/2026-12-23-unnati-four-areas-design.md`

## Global Constraints

- `CLAUDE.md`, all of it. Especially: three places, a part with nothing to count is left out, colour never alone, nothing wider than an iPhone, `UnderCover`.

## Review Focus

- Someone who scored once: one number, no change, no empty columns.
- A fact answered in some weeks and not in others, or for another area after a new plan: dashes, and a change only between answered ones.
- Two scorings on one day, also from two devices: one column, the newest.
- A new setup after a weekly scoring: starts from the scores, never carries the old fact along or sends it to Gemini.
- Six scorings with a 10 on an iPhone: nothing is cut off.

## Task 1: the table

**Files:** create `src/lib/coach/areas.ts`, `tests/unit/coach/areas.test.ts`; modify `src/lib/records.ts`, `src/lib/export.ts`, `tests/unit/export.test.ts`.

```ts
export const FACTS: Record<Pillar, { ask: string; row: string }>;
export const lastScores: (profiles: Profile[]) => Scores;                 // the newest four, or 5 each; never `days`
export const scoringDue: (profiles: Profile[], sunday: LocalDate) => boolean;
export interface Area { pillar: Pillar; scores: number[]; days: (number | null)[] | null }
export function areas(profiles: Profile[]): { dates: LocalDate[]; rows: Area[]; newest: Profile } | null;
export const change: (values: (number | null)[]) => string | null;        // "Up 2", "Down 1", "Same"; null below two
```

- [ ] Tests for each line of the Review Focus but the last. Run, expected: fail. Build. Run, expected: pass. Commit.

## Task 2: the section, the button and the fact

**Files:** create `src/features/growth/areas.tsx`, `tests/e2e/areas.spec.ts`; modify `growth-screen.tsx`, `your-week.tsx`, `graduation.tsx`, `setup.tsx`, `sprint-card.tsx`, `src/lib/guide.ts`, `tests/unit/guide.test.ts`, `CLAUDE.md`, the roadmap.

- [ ] Browser tests: the table after two scorings; the fact for the area of the plan and only that; Save without the fact; change it on the same day, not later; the button in a quiet week and not twice; hidden on a private day; six columns fit. Run, expected: fail. Build. Run, expected: pass.
- [ ] Full run in four looks. Commit, push.
