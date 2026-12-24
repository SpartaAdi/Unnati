# What I feared, what happened: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Put what he feared next to what happened, and show it when he hesitates.

**Architecture:** Two columns on `situations`. One pure module, `src/lib/coach/proof.ts`, finds and counts. The steps he sees are changes to pages that exist.

**Spec:** `docs/superpowers/specs/2026-12-24-unnati-fears-design.md`

## Global constraints

- `CLAUDE.md` holds. The migration is written and tested here, and added to PGA Project only after the owner's yes. The database comes before `main`.
- A meeting: `feared` is set and `mood_check_id` is empty (`isMeeting`).

## Review focus

- A fear on an entry that became private, or was deleted on the other device while he answers.
- Done tapped with an empty box, twice, or while the text is too long.
- A meeting left open: it must not change the EQ score, the hours or what Gemini reads.
- An old item without a fear: "How did it go?" stays as it was.
- Long words and long texts on 390px.

### Task 1: columns, counting, copy, Gemini

**Files:** `supabase/migrations/20261224090000_fears.sql`, `src/lib/records.ts`, `src/lib/coach/proof.ts`, `src/lib/situations.ts`, `src/lib/progress.ts`, `src/lib/coach/digest.ts`, `src/lib/export.ts`, `src/lib/coach/material.ts`, `asks.ts`, `ask.ts`, `src/lib/server/instructions.ts`, and their tests.

**Produces:** `isMeeting(s)`; `Ask` gains `"met"`; `proofs(situations, checks)` newest first; `proofFor(all, checks, pattern?)`; `proofLine(all)`; `Line.feared?`.

- [ ] Failing tests in `tests/db/fears.test.ts`, `tests/unit/coach/proof.test.ts` and the existing files, then the code, then commit.

### Task 2: before, after, and the proof

**Files:** `src/features/write/proof.tsx`, `views.tsx`, `write-dialog.tsx`, `clean-drafts.tsx`, `src/features/today/take-a-moment.tsx`, `open-list.tsx`; `tests/e2e/fears.spec.ts`.

- [ ] Failing browser tests for each row of the spec's first table, then the code, then commit.

### Task 3: Growth, and Borrow confidence goes

**Files:** `src/features/growth/fears.tsx`, `growth-screen.tsx`, `sprint-card.tsx`; delete `confidence.tsx`; `src/lib/guide.ts`, `CLAUDE.md`, roadmap; `tests/e2e/fears.spec.ts`, `sprint.spec.ts`, `tests/unit/guide.test.ts`.

- [ ] Failing tests, then the code, then commit.

### Task 4: checks

- [ ] Every check in four looks, screenshots, one fresh review, one fix pass, push to the branch.
