# A page from my journal: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** He pastes a page from Apple's Journal into the + box, says which day it is from, and it counts and is read as that day.

**Architecture:** A page is an entry (`mood_checks`) with `source` `journal`: `local_date` is the day of the page, `created_at` the moment he pasted it. `src/lib/coach/journal.ts` holds the few rules that differ. The + box gets two more views. No new table, no new request.

**Tech stack:** as in the repository, nothing new.

**Spec:** `docs/superpowers/specs/2026-12-27-unnati-journal-design.md`

## Global constraints

- Everything in `CLAUDE.md`, above all: one box for writing, saved on the device first, the safety check before anything else, no words of his in new places.
- The database goes live before the app, each with the owner's yes. The sender `remind` is not touched.

## Review focus

- A page pasted between midnight and 4 am: "Today" is the evening before, as for closing the day.
- A page whose day is changed later, or that turns from a page of yesterday into an old one: nothing opens by itself.
- Many old pages in one evening: what is newest and what is new to the AI goes first when there is no room for all.
- Dangerous words in an old page: help opens, the page is private, and "Saved to ..." is not shown.
- A page pasted on the other device, or into the older app: no crash, same day, counted once.

### Task 1: The rules and the counting

**Files:** create `src/lib/coach/journal.ts`, `supabase/migrations/20261227163000_journal.sql`, `tests/unit/coach/journal.test.ts`. Change `records.ts` (`source`), `week.ts`, `progress.ts`, `drives.ts`, `export.ts`, `use-card.ts`, `today-screen.tsx`, `entry-list.tsx`, `tests/db/core.test.ts`.

**Produces:**
- `isPage(c)`, `timed(checks)`: all but pages. `latestFirst(a, b)`: by day, then by the moment.
- `isOldPage(c, now, zone)`: from before yesterday, counted from `eveningDate(now)`.
- `already(checks, text)`: the entry with exactly these words, or undefined.
- `pageDay(date, today)`: "Friday 18 December", with the year when it is another one.

- [ ] Tests first: the database takes `journal` and still refuses other words. Five hard pages make no "When it gets hard", no better reminder time and no part of the day in "What drives me". They do count in `topPatterns`, `weeks`, `lastDays`, `activeDays`. My copy says "from my journal" instead of a time.
- [ ] `timed` in `hardTimes`, `betterTime`, `drivers` (`part`) and the sky. `latestFirst` in `drivers`.
- [ ] `use-card.ts`: a page is no `goodChecks`, and one pasted after `done_at` does not change that day's card.
- [ ] `entry-list.tsx`: "From my journal" in the place of the time, no "Keep it as a win".

### Task 2: What the AI reads

**Files:** `asks.ts`, `material.ts`, `instructions.ts` and their tests.

- `when` can be `"3 days ago, journal"` and any age up to 9,999 days. `Line.fresh?: true`: a page that no evening answer has read yet (`daily_cards.coach.read` up to that day).
- `linesOf`: a page goes along when its day is in the window, or the day he pasted it. Room goes to today and yesterday, then to what is fresh, then to the newest. The list stays newest first.
- `instructions.ts`: "a page from their journal, about the whole day". In the evening, fresh older pages get a part of their own with numbers, "for their profile, not for what tomorrow is about". `grow` may use them.
- [ ] Tests first, then the code: a page from 40 days ago pasted today is in tonight's request, marked fresh, and no longer fresh once a card has read it. After two weeks it is gone. The server takes both and refuses "0 days ago" and a date.

### Task 3: The page

**Files:** create `src/features/write/journal-page.tsx`, `tests/e2e/journal.spec.ts`. Change `write-dialog.tsx`, `views.tsx` (`Write` gets `onJournal`, `Entry` the day), `use-coach.ts`.

- `use-coach.ts`: `Heard` gets `filed`. An old page opens nothing and asks nothing, also when edited, corrected or cleared of danger. A good page has no pattern of the reader and is no win. `moveTo(id, date)`.
- `JournalPage({ onSaved, onAlready })`: `Chips` Today, Yesterday, Another day (`<input type="date">` from 2000 up to today), box with `draftKey="journal"`, "On the whole, was it good or tough?", Good and Tough only with a day and words, `KEEP`. With words and no day: "Pick the day first."
- `Filed({ entry, again, onAnother, onOpen, onClose })`: as in the design. The sentence about the AI only when one reads it.
- `Entry` of a page: the day in a date field, and "Move it to Friday 18 December" once another one stands there.
- [ ] Tests first, in four looks: today with a reply, an old page filed and "Another page", the same page twice, move the day, danger, kept here, closing half way and coming back, nothing on the sky, the other device.

### Task 4: Help, checks, review

- [ ] `guide.ts`, `CLAUDE.md`, roadmap row 4h. All checks, one fresh review, one round of fixes, push to the branch, handoff file. Then ask for the database change and for `main`.
