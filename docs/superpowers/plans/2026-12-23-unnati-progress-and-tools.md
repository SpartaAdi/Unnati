# Unnati: progress and tools, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** started on 2026-12-23, on the owner's word: "complete everything and anything that has to be built", with his own testing at the end.

**Goal:** build what is left of the first design, in the shape of the one-box design, without a new table and without a new request to Gemini.

**Architecture:** everything is worked out on the device from what is already saved. Pure functions in `src/lib/progress.ts` count, small parts in `src/features/` show. Nothing here needs a live database change.

**Tech Stack:** as before. No new package.

**Spec:** `2026-12-22-unnati-rebuild-design.md` §4.2 to §4.6, changed by `2026-12-23-unnati-one-box-design.md` (three places, one box, no streak that can be lost).

## What is built, and in which shape

| From the first design | Now |
|---|---|
| XP and levels | In Me, "My progress". Worked out from his entries, so there is no table. A line in Today, once, when a level is reached |
| Streak with two grace days | "Days I showed up" and "Full weeks" (five days or more). Both only grow |
| EQ score | In Growth, from the fifth active day. Four parts, 14 days, the change since last week |
| Time-of-day grid, mood share | In Growth, "When it gets hard", from the fifth hard moment |
| Tough Moment Prime, Solo Calm | One tool in Today, "Take a moment": 30 seconds before a meeting, or 5, 10 or 15 quiet minutes |
| Morning Deep Question | One question a day to sit with, inside the quiet minutes. No writing needed |
| Confidence Transfer | In "My 30 days": "Borrow confidence". Ends in today's focus |
| Day-30 graduation | In "My 30 days" after day 30: then and now, then the next plan. Earlier plans stay readable |
| Page guide, Ask Unnati, glossary, tour | One `?` at the top of every place: three lines about the page, and answers found on the device |
| Privacy blur | An eye next to it. Covers the page until he taps again |
| Export | In Me, as text (Markdown) and as data (JSON) |
| Unlock roadmap | In Me, "What comes next". The only place that names something that is not there yet |

**Not built, and why**
- **Locks and "Unlock all":** a part shows up when it has something to say. A lock would hide what he already earned by writing.
- **AI answers in Ask Unnati:** a question typed there is likely about himself. The box is the place for that, with its hiding and safety check.
- **Tap-to-define words:** there is no jargon left to define. The words are in the guide.
- **A tour before the first screen:** Start here and the guide do its work, and nothing stands between him and the first entry.
- **XP for opening things:** points are for noticing and doing, not for tapping through pages.

## Global Constraints

- `CLAUDE.md`, all of it. Especially: three places, one box, no `maxLength`, inputs 16px or larger, every text box checks for unsafe words, private entries are never counted, no network request on a tab tap, colour never alone, Reduce Motion.
- No new table, no new column, no new request to Gemini.
- Points reward good and tough entries the same, and never how he felt.
- Wide screens and iPhone, light and dark.

## Review Focus

- Someone with one entry, or none: no empty chart, no "0 of 0", no broken score.
- A deleted or private entry: gone from every count, and still in the export only as what it is (private: marked, deleted: absent).
- A time zone change or an evening after midnight: the day it belongs to stays.
- The quiet timer when the phone locks, the app is put away, or Reduce Motion is on: it ends on time, by the clock and not by counting ticks.
- The covered page: nothing of his is readable or reachable by keyboard, also after a reload, and before the first paint.

## Task 1: The counts

**Files:** create `src/lib/progress.ts`; test `tests/unit/progress.test.ts`.

**Produces**

```ts
export type Everything = { [T in "mood_checks" | "situations" | "good_things" | "wins" | "evenings" | "daily_cards"]: RecordOf<T>[] };
export function points(all: Everything): number;
export function level(points: number): { n: number; name: string; from: number; next: number };
export function activeDays(all: Everything): LocalDate[];              // sorted, once each
export function week(days: LocalDate[], today: LocalDate): boolean[];  // Monday to Sunday
export function fullWeeks(days: LocalDate[], today: LocalDate): number;
export function eq(all: Everything, until: LocalDate, timeZone: string, now: Date, days?: number): Eq | null;
export interface Eq { score: number; parts: { awareness: number; recovery: number | null; expression: number | null; reframing: number | null } }
export function hardTimes(checks: Check[], today: LocalDate, timeZone: string): HardTimes | null;
export interface HardTimes { cells: Record<Part, number[]>; most: string; good: number; tough: number } // Monday first
export function comesNext(all: Everything, today: LocalDate): { name: string; when: string }[];
```

- **Points:** a written or tapped entry 10, a good thing 10, the morning card done 15, a practice done 15, an evening closed 25, something hard closed with a choice 40, a win 50. Private entries 0.
- **Levels:** from 0, 200, 500, 900, 1,400 and so on, each step 100 longer. Names: Noticing, Naming, Pausing, Choosing, Speaking, Letting go, Steady, Grounded, Open, Calm. After that the name stays Calm.
- **Active day:** a day with an entry, a good thing or a closed evening.
- **Full week:** five active days or more, Monday to Sunday.
- **EQ:** null before five active days. Each part 0 to 25: *Awareness* check-ins out of four a day since he began, 70% is full; *Recovery* median hours from open to closed: up to 4 is 25, 24 is 18, 48 is 10, longer 4, and something still open counts with its age; *Expression* share of Say it and Do one thing that is closed; *Reframing* wins, four is full. A part with nothing to count is null and left out, the rest is scaled to 100.
- **Hard times:** tough entries of 30 days, by part of the day and weekday. Null below five. `most` is one plain sentence, or says that there is no clear time.
- **Comes next:** EQ score, When it gets hard, Your week, What drives me, Then and now, each with its condition in plain words, and only while it is not there.

- [ ] Write the tests with these numbers, also for one entry, for none, for a private one, for the fifth day, and for an evening at 00:30. Run. Expected: fail. Build. Expected: pass. Commit.

## Task 2: My progress, the level line, welcome back

**Files:** create `src/features/me/progress.tsx`, `src/features/today/lines.tsx`; modify `me-screen.tsx`, `today-screen.tsx`, `week-line.tsx`; test `tests/e2e/progress.spec.ts`.

- **Me, first section:** "Level 3: Pausing", a bar with "340 of 500 points", seven days with letters, "Days I showed up: 12", "Full weeks: 2. Five days are enough." A tap on "How points work" lists them. "What comes next" lists what is not there yet.
- **Today:** "Level 3: Pausing" once per level and device, a tap goes to Me. Not on the very first look at a device, so a new phone does not celebrate.
- **Welcome back:** "Welcome back. Nothing to catch up on." when the last active day is three or more days ago, until he writes.

- [ ] Browser tests: points after an entry, the same on the other device; the line comes once; welcome back goes after an entry; a private entry adds nothing. Fail, build, pass, commit.

## Task 3: EQ score and When it gets hard

**Files:** create `src/features/growth/eq-score.tsx`, `src/features/growth/hard-times.tsx`; modify `growth-screen.tsx`; test `tests/e2e/numbers.spec.ts`.

- **EQ score:** the number, "5 more than a week ago", four bars with name and one line each. "Counted from what you do here. It is not a test."
- **Grid:** four rows, seven columns, the count in each cell, a darker cell for more. A real table, so a screen reader reads it. The sentence above it. "18 good, 9 tough in 30 days" below, without a judgement.

- [ ] Browser tests: hidden before day five and the fifth hard moment, right numbers after, nothing wider than the screen. Fail, build, pass, commit.

## Task 4: Take a moment

**Files:** create `src/lib/coach/questions.ts`, `src/features/today/moment.tsx`; modify `today-screen.tsx`; test `tests/unit/questions.test.ts`, `tests/e2e/moment.spec.ts`.

- **A quiet button in Today,** always there. The page offers "30 seconds before a meeting" and "5, 10 or 15 quiet minutes".
- **Before a meeting:** a circle breathes, 4 seconds in, 6 out. Below it today's focus and one thing to remember.
- **Quiet minutes:** the circle, the time left, and the question of the day. At the end "Write it down" opens the box, and today's practice is ticked if it was to sit quietly.
- **The clock decides,** not a tick count. The screen stays on while it runs, where the device allows it. With Reduce Motion the circle stands still and the words change.
- On a day with a private entry: only the circle.
- 30 questions about how he thinks, leads and lives. No one's childhood, no feelings to prove.

- [ ] Fail, build, pass, commit.

## Task 5: Borrow confidence, and after day 30

**Files:** create `src/features/growth/confidence.tsx`, `src/features/growth/graduation.tsx`; modify `sprint-card.tsx`; test `tests/e2e/sprint.spec.ts`.

- **Borrow confidence:** which area he is sure in (the highest score comes first), what he does there that makes it work, and one sentence for the area of his plan. "Make it my focus" saves it as today's, or tomorrow's once the day is closed. The first two answers are not saved.
- **After day 30:** "30 days done". First the four sliders, if he has not scored since. Then each area then and now, EQ of the first and last seven days, wins, and how often he said it the same day. Then "Plan the next 30 days".
- **Earlier plans:** a list with the result and the dates, once there is one.

- [ ] Fail, build, pass, commit.

## Task 6: The guide and the cover

**Files:** create `src/lib/guide.ts`, `src/features/help/guide.tsx`, `src/components/shell/corner.tsx`; modify `page.tsx`, `today-screen.tsx`, `layout.tsx`, `globals.css`, `icons.tsx`; test `tests/unit/guide.test.ts`, `tests/e2e/corner.spec.ts`.

- **`?`:** three lines about this page, then "Ask" with a field. It looks through about 25 answers on the device while he types. Unsafe words show "Talk to someone" at once.
- **Eye:** covers everything below the title. One button, "Show", takes it away. Kept per device and set before the first paint.

- [ ] Fail, build, pass, commit.

## Task 7: Export

**Files:** create `src/lib/export.ts`, `src/features/me/export.tsx`; test `tests/unit/export.test.ts`, `tests/e2e/export.spec.ts`.

- **As text:** one Markdown file, newest day first, in plain words. **As data:** one JSON file with every record. Both on the device only. On iPhone the share sheet, else a download.

- [ ] Fail, build, pass, commit.

## Task 8: Ready for the live address

- [ ] The old installed app: its addresses (`/blueprint`, `/trends`) open the new places, and its saved files are removed when the new worker takes over. Test it with a cache named like the old one.
- [ ] `CLAUDE.md`, the roadmap and the status lines of all plans.
- [ ] Every check, the speed tests alone, one independent review of everything since `226c48f`, one fix pass, push, look at the preview.
- [ ] One list for the owner: what to test, and what needs his yes (the reminder function, launch, the old tables and the old reminders).
