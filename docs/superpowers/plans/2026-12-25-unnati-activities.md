# More room, and something to do: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 15,000 characters wherever he tells something, and one fitting activity after a hard moment, in the plan and for each day.

**Architecture:** One migration (limits, table `activities`). A fixed list in `activities.ts` that picks by pattern and by what helped. Gemini's answers for `tough`, `plan` and `evening` get `activity` and `todo`. The screens read them through one hook.

**Tech stack:** as in the repository, nothing new.

**Spec:** `docs/superpowers/specs/2026-12-25-unnati-activities-design.md`

## Global constraints

- Everything in `CLAUDE.md`, above all: one box for writing, saved on the device first, no words of his in new places, no fourth place.
- The database goes live before the app, each with the owner's yes.
- Answers saved before today have no `activity`. They must keep working.

## Review focus

- Text of 15,000 characters in Hindi without a full stop: saved, read, hidden and sent without the page standing still.
- Several long entries in two weeks: the newest go along, and one that does not fit does not stop the older ones.
- An activity for an entry that is deleted, made private or kept here, also from the other device.
- An activity begun before 4 am or before midnight and ended after: it belongs to the day it was begun for.
- Closing the box in the middle of a writing activity: the text is still there next time.

### Task 1: More room

- `supabase/migrations/20261225090000_activities.sql`: 15,000 for `mood_checks.note`, `situations.note, words, outcome, feared`, `good_things.note`, `evenings.note`, `wins.note`; table `activities` (`activity`, `mood_check_id`, `lighter`) with guard, index, rights and policies like the nine others; `activity` as a third `source` of an entry.
- `records.ts`: `activities`. `long-text.tsx`: `ROOM_TO_WRITE = 15_000` as the default. `FEAR_MAX` and the 500 for his words go.
- `asks.ts`: `ENTRY = 40_000`. `route.ts`: `LARGEST = 400_000`. `material.ts`: `ROOM = 120_000`, and an entry that does not fit is skipped.
- `hide.ts`, `placeholders.ts`, `signals.ts`: no work that grows with the square of the length.
- Tests: `tests/db/activities.test.ts`, `core.test.ts`, `long.test.ts`, `material.test.ts`, `coach-route.test.ts`, `long-text.spec.ts`.

### Task 2: The activities

- `activities.ts`: `ACTIVITIES`, `ACTIVITY_KEYS`, `isActivity`, `WRITES`, `activityOrder(pattern, rows, planned?)`, `whatLifts(rows)`, `todosFor(check, his)`, `todoNow({ checks, rows, sprint, coach, mostly, practice, date })`, `dayOf(begun, now, zone)`.
- `asks.ts`: `Todo { activity, todo }` in `ToughReply`, each plan and `EveningAnswer`; `Known.lifted`. A wrong activity refuses the answer, an unusable sentence becomes null.
- `instructions.ts`: the list, the tasks and the shapes. `material.ts`: `lifted`. `sprint.ts`: the plan keeps them.
- `progress.ts`: 15 points, and the day counts. `situations.ts`: `linkedTo` takes the rows along. `export.ts`: "Did: …".
- Tests next to each.

### Task 3: The screens

- `features/write/`: `todo-card.tsx` (card with "Do it now" and "Another one"), `do-page.tsx`. `ui/breath.tsx` for both places with the circle.
- Reply, the app's own page, third time, For today, plan page, plan card, Growth, help text, the 30 examples in Me.
- Tests: `tests/e2e/activities.spec.ts` in four looks.

### Task 4: Checks

- All checks, one fresh review, one round of fixes, push to the branch, handoff file. Then ask for the database change.
