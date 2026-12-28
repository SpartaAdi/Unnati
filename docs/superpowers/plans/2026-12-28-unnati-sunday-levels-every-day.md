# The Sunday review, levels, every day: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Everything that is left of "Unnati knows me": a talk about his week every Sunday, personality and levels he can see move, and one task a day with a small version.

**Architecture:** Two small tables (`traits`, `proofs`) and four columns. Levels, stops and what is due are counted from saved rows each time, never stored. The AI points to moments and finds words, the app counts. The old parts that said the same thing in another way (points, EQ score, practice, "Your week", "What drives me") go.

**Tech stack:** as in the repository, nothing new.

**Spec:** `docs/superpowers/specs/2026-12-27-unnati-knows-me-design.md`, sections 2 to 6, 9, 10 and 11.

## Global constraints

- Everything in `CLAUDE.md`. Three places, one box, no new tab. No streaks, no badges, no open chat.
- A level never goes down, and nothing says what he missed. No task, level or line of the profile on a lock screen.
- His words are never copied: proofs, sentences above a question and "Then and now" are places in his texts, looked up each time.
- The live order at the end: database, then the app, then the sender `remind`, each with his yes.

## Decisions the design leaves open

- **The plan** (`sprints.feeling_shifts`) has one line for each ability in focus. `from` is the ability, `pattern` the closest of the ten patterns, or none. A plan from before keeps its pattern in `from`.
- **First levels** stand in `app_settings.abilities` as `{ [ability]: { level, since } }`. Only proof from `since` on counts, so a level he sets himself starts to count anew.
- **One entry proves one thing per ability:** the id of a proof comes from both. A moment that shows level 4 also shows level 3. Two levels in one go are possible, as after a good month.
- **"The old way"** is a moment that shows a level below his own. The AI gives the level a moment shows, high or low, and the app compares.
- **The task** is called `focus` in the data, as before: `daily_cards.focus` is his own, `coach.focus` the AI's. New: `coach.small` and `daily_cards.task_done` (`full`, `small`, `no`). `practice` and `practice_done` stay for old rows only.
- **The Sunday review** is three requests: page 2, page 3, and the end. Page 1 is always the same question, so it is there at once. Its answers are rows in `talk` with `kind` `sunday`, the day of that Sunday, and fixed numbers: 1 and 2 for page 1, 3 to 5 for page 2, 6 and 7 for page 3, 8 for page 4.
- **"Just close the day"** stands below the review on Sunday evening. Without it, reminders would go on for someone who has no ten minutes tonight.
- **A message he wants to send** is not saved: it is on the device until he is done.
- The requests `question`, `plan` and `week` go, and `month`, `sunday`, `review` and `message` come. An older copy of the app falls back on its own words for a day.

## Review focus

- He stops the review half way and goes on on the other device, on Monday, or not at all.
- An entry that proves a level is deleted, edited, made private or kept here.
- Days without the task at the very start, on a day without a card, and in the days after a plan ended.
- Danger in an answer on Sunday, in a message he pastes, and in his answer to a question back.
- Without an AI, or with one that fails half way: every page still ends in a next step.

### Task 1: The database

`supabase/migrations/20261228062536_levels.sql`, `records.ts`, `local-store.ts`, `export.ts`, `tests/db/levels.test.ts`.

- `traits (answers jsonb)`: twenty numbers from 1 to 5, null while he has not come to one. `proofs (ability text, level smallint 1 to 5, mood_check_id uuid, mine boolean)`: `mine` false is his no.
- `app_settings.abilities jsonb`, `sprints.goals jsonb`, `daily_cards.task_done text`, `talk.about jsonb`. All blank after a delete, also one from the older app.
- [ ] Tests first: owner only, a delete blanks, the older app deletes a row with a new column.

### Task 2: The rules

- `origin.ts`: what was in `drives.ts` about places in his texts. `drives.ts` goes.
- `abilities.ts`: `ABILITIES`, `levelNow(ability, first, proofs, entries, today)` gives `{ level, next, days, needsCare, proofs }`. Three moments on three days, or in three weeks for calm 4, close 3, body 3 and body 4. Care: three times the old way in 14 days and never the new.
- `traits.ts`: `STATEMENTS` in the published order, `traitScores(answers)`, `rounds(rows)`, due after 30 days.
- `task.ts`: `taskFor` (his, the AI's, else one of the app's for an ability in focus), `stopped(cards, today)`: two days in a row without it, `backFaster(cards, today)`.
- `sunday.ts`: `reviewOn(now, zone)`, `sundayNow(rows, sunday)`, `ownPage(n, ...)`, `monthly(...)`, `areaOf(sunday)`.
- [ ] Unit tests first for each.

### Task 3: The AI

- `known` gets `levels`, `traits`, `tasks`. `mine` and `practice` are only read past.
- `month`: area, result, up to six abilities, each with first level, the words that show it, a line "If ..., I ...", a belief and a truer one; two goals at most; the first task with its small version.
- `evening`: the task and its small version instead of focus and practice, and `proofs`.
- `tough` and `good`: `ask`, one question back or none, and `habit` when it is one of his patterns. `asked` in the request: his answer, and then no second question.
- `sunday`: one page of questions, each with the entry and the words it is about. `review`: what stood out, the one change, new lines, lines that may be over, proofs, and once a month the pair for "Then and now".
- `message`: how it may look from the other side, how it may sound, a calm first sentence, a calmer version if it needs one.
- [ ] Tests first: what is let through, what is refused, what never goes along.

### Task 4: Every day

- Morning card: Aim for, Remember, Look out for, One thing. "For today" has "Did it" and "Small version today". After a stop the small one stands there by itself.
- Evening: how the task went, and tomorrow's task to change or keep.
- Reply: the pattern said kindly, and at most one question back. The answer is part of the entry.
- "Before I say or send it" in "Take a moment", and beside the words he wants to say.

### Task 5: Personality, levels, the plan

- After the talk: twenty statements, one tap each, while his profile is being written. Then profile, four scores, levels, plan.
- `Setup`: four scores, "Where you stand" (up to six abilities, two in focus, first level each), the plan with one line per ability, goals, first task.
- `SprintCard` and `Graduation` with levels then and now.

### Task 6: Sunday

- Card on Today from Sunday 10 am to Tuesday night: "Start" and "Tonight". In the evening it stands in the place of "Close the day".
- `SundayDialog`: four pages, "That's enough", then the end: next week, lines to look at, levels that moved, then and now, a better reminder time.
- The reminder of a Sunday evening says "Your week". Late evenings keep their repeats after midnight.

### Task 7: Growth, Me, help

- Growth: back faster, my levels, my profile with personality, my 30 days, "Look closer" with one line for each of the rest.
- Me: days, no points. "What comes next" speaks of the new parts.
- Guide, `CLAUDE.md`, roadmap, design status.

### Task 8: Checks

All five commands, one fresh reviewer, one fix pass, push to the branch. Then his yes.
