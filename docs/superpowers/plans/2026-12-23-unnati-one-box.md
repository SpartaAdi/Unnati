# One box: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps follow test first, then code.

**Goal:** The whole daily loop, from words to a closed situation to tomorrow's focus, worked out on the device, with Gemini given labels only.
**Architecture:** Pure functions in `src/lib/coach/` read, tally and plan. Screens show their results and save through `useStore`. One server route takes a strict digest and returns two short lines.
**Tech stack:** as in the foundation. No new packages, no database change.
**Spec:** `docs/superpowers/specs/2026-12-23-unnati-one-box-design.md`, and the 2026-12-22 design where that one is silent.

## Global constraints

- `CLAUDE.md` holds. Replace "Four tabs" wording with three places.
- His words are never sent anywhere but his own database. A test reads every request body.
- `mood_checks.review` holds `{ pattern, place, strength, step, lighter }`. No migration.
- An entry marked private is never tallied, never asked about, never in the digest. No coaching until the next 04:00.
- A day runs from 04:00 to 04:00 for the evening only.
- Copy: plain, short, no jargon, no blame, never "you should have".

## Review focus

1. The reader gets it wrong: one tap corrects it, nothing is lost, and the same words read better next time.
2. Everyday exaggeration ("this deadline is killing me", "mar gaya yaar") never opens the help page; real danger in all three languages does.
3. The app closes right after Done: the entry is there and the situation can be picked up from Today.
4. An evening at 00:30 belongs to the day before; its card shows that same morning.
5. Gemini off, slow, or answering nonsense: tomorrow's card is already there and stays.

## Tasks

### 1. Safety
`src/lib/coach/safety.ts`: `soundsUnsafe(text): boolean`, `coachingPaused(now, timeZone, tables): boolean`. `day.ts`: `eveningDate(at, timeZone)`.
Tests: the two phrase tables of the earlier plan's Task 2, plus the 00:30 and 04:00 cases.

### 2. Reader
`src/lib/coach/{words,lexicon,read}.ts`: `read(text, past?): Reading` where `Reading = { side: Side | null; feeling: string | null; pattern: Pattern | null; place: "work" | "home" | null; strength: 1 | 2 | 3; handled: boolean }`.
Tests: named cases for "not", "but", Hindi word order and handled moments; a labelled set written before the lists; a second set of 120 written by someone who has not seen the lists. Targets on the unseen set: side 85%, pattern (first or also fair) 65%. The result is recorded here whatever it is.
Result: side 73% (target missed, so Good and Tough became the save buttons), pattern 69% (target met), wrong 11%, in the first three 93%.

### 3. Playbook and arithmetic
`src/lib/coach/playbook.ts`: `PATTERNS`, `STEPS`. `src/lib/coach/tally.ts`: `bestFirst(options, tries)`, `topPatterns(checks, situations, today)`, `tomorrow(...)`: the text of a daily card. `src/lib/situations.ts`: `openSituations`, `askAbout`, `linkedTo`.
Tests: untried goes before failed; an entry today outweighs two from ten days ago; private and deleted entries never count.

### 4. Three places and the box
`tabs.ts`, `dock.tsx`, `sidebar.tsx`, `dialog.tsx`; `src/features/write/*`. `/pulse` opens the box.
Tests: words saved before anything else happens; correcting; three-tap path; unclear; unsafe; draft kept; N opens it on Mac but not while typing; the earlier saving tests move from good things to entries.

### 5. Today
`src/lib/today-plan.ts`; `src/features/today/*`: one card, still open with one question, today's entries (edit, delete with what goes with it).

### 6. Evening and morning
`src/features/{evening,morning}/*`.

### 7. Growth and the 30-day plan
`src/features/growth/*`.

### 8. Gemini's evening note
`src/lib/coach/digest.ts` (labels only), `src/app/api/note/route.ts`, "What Gemini gets" in Me.
Tests: a digest from entries full of unique words contains none of them; the route refuses unknown labels, no token, and answers 204 without a key.

### 9. Gate, independent review, preview.
