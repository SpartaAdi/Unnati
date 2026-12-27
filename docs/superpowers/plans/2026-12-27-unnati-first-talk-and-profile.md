# The first talk and my profile: plan for step 2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app asks him about ten questions that build on everything he has told it, turns the answers into a profile he can correct line by line, and sends all of it along with every request. Before that, one small piece by itself: a reminder says since when it asks.

**Architecture:** Two new tables, `talk` (questions and answers) and `facts` (profile lines). Two new fixed requests: `talk` gives the next one to three questions, `profile` gives lines, each with his own words as its source. The device looks every source up again, and a line without one is dropped. All rules about lines and pages are in two pure files that the screens read. The reminder needs no database change: the sender already knows when he last wrote.

**Tech stack:** as in the repository. Nothing new.

**Spec:** `docs/superpowers/specs/2026-12-27-unnati-knows-me-design.md`, sections 1, 2, 8, 11 and "Order", step 2.

## Three parts, each usable by itself

| Part | Tasks | Goes live with |
|---|---|---|
| **2a. The reminder** | 1 | `main`, then the function `remind` |
| **2b. The first talk and my profile** | 2 to 9 | the two tables, then `main` |
| **2c. The Sunday review** | its own plan, right after 2b | `main` only: its answers go into `talk` too |

Until 2c, "Your week" and closing the day on Sunday stay as they are.

## Changes to the approved design

1. **The open page is skipped when he has already told about himself.** His text in `app_settings.memory` is the start of the talk. Without one, the open page comes first and is saved there, with room for 40,000 characters. One text about him, not two.
2. **No page "What I understood".** "Bring ... up to speed" shows that already, and the profile at the end is the better version of it.
3. **The twenty statements and the first levels come with step 3.** The talk ends with the profile and the 30-day plan.
4. **An answer has no "Keep this one here".** Every question can be left empty instead. Entries keep the box.
5. **In 2b only he closes a line of the profile.** That the AI suggests it comes with 2c, where the whole profile is looked through.
6. **After three days without an entry the reminder names no date.** "Since Friday 18 December" would read like a reproach, and the design says: no reminder of what he missed.

## Global constraints

- Everything in `CLAUDE.md` that a task does not change: saved on the device first, one box, three places, no scroll areas, no error from an AI shown to him, safety check first, plain short English.
- Every live change needs the owner's yes: the function `remind`, the two tables, each push to `main`. The tables go live before the app, or nothing syncs any more.
- No AI model names in code, tests, comments or commits. No sentence from his life in this repository: the examples in tests are invented.
- Never sent: private entries, "Keep this one here", anything while Nobody answers, anything until 4 am on a day with a private entry.
- An older copy of the app can send requests for days: `known` gets only optional fields, and `question` stays a valid request on the server although the new app never asks it.
- Limits: at most 12 questions, 1 to 3 on a page. A question has at most 240 characters, an answer 15,000, a line 200. At most 3 lines "In short", 6 "My people", 4 in each other part. At most 3 new lines from one evening.
- A lock screen never shows a line of the profile, a feeling, a count or a word of his. The time of his last entry is allowed: he asked for it.

## Review focus

- A new phone gets the profile before the entries it comes from. No line may be deleted: a source is gone only when its row is known to be deleted (`store.isDeleted`), never when it is merely missing.
- He edits his long text. Every quote after that place moves, and must still be found.
- Both devices have the talk open, or both make the evening's lines. One set of questions and one set of lines, no question answered twice.
- The AI copies his words slightly wrong, so many lines lose their source. He sees the ones that hold and "Try again", never an empty profile without a word.
- Hard words about something long over: help opens first, and his text is not lost, whatever he taps, and also when he closes the app right there.

## Files

| File | What it is for |
|---|---|
| `src/lib/reminders/slots.ts`, `message.ts`, `remind.ts` | since when a reminder asks |
| `supabase/migrations/<time>_talk_and_facts.sql`, `src/lib/records.ts` | the two tables |
| `src/lib/coach/talk.ts` | which question is next, when the talk is over, the ten fixed questions |
| `src/lib/coach/facts.ts` | the parts, which lines stand, what may be sent, sources |
| `src/lib/coach/asks.ts`, `material.ts`, `src/lib/server/instructions.ts`, `claude.ts`, `gemini.ts` | the requests `talk` and `profile`, and what goes along everywhere |
| `src/features/talk/talk-dialog.tsx`, `past-or-now.tsx` | the talk |
| `src/features/growth/profile.tsx`, `profile-page.tsx`, `told-list.tsx` | the profile, and all he has told |
| `src/features/growth/setup.tsx`, `src/features/today/start-here.tsx`, `src/lib/store/setup.ts` | lose the three questions, keep sliders and plan |

---

### Task 1: The reminder says since when (part 2a)

**Files:** Modify `src/lib/reminders/slots.ts`, `message.ts`, `remind.ts`, `src/features/today/today-screen.tsx`, `CLAUDE.md`. Test `tests/unit/slots.test.ts`, `reminders.test.ts`, `remind.test.ts`, `tests/e2e/banner.spec.ts`, `today.spec.ts`, `reminders.spec.ts`.

**Produces:** `sinceQuestion(last: Date | null, now: Date, timeZone: string): string` in place of `checkQuestion`, and `reminderMessage(slot: Slot, practice: Todays | null, since: string): PushMessage`. The card on Today shows the same sentence.

| His last entry | The sentence |
|---|---|
| today, 10:05 am | How have you been since 10:05 am today? |
| yesterday, 9:10 pm | How have you been since 9:10 pm yesterday? |
| two or three days ago | How have you been since 4:10 pm on Friday 25 December? |
| longer ago | How have you been lately? |
| none yet | How is it going so far? |

- [ ] Failing tests for the five rows, for 12:30 am (that is "today"), and for a time zone in which the day differs from UTC.
- [ ] A practice stands on a second line and no longer in place of the question. 10 am: `Today's practice: ...`. 6 pm: `Did you get to today's practice?`, and a tap opens Today. The evening reminder stays as it is. Test: `reminderMessage(2, walk, "S").body === "S\nDid you get to today's practice?"`.
- [ ] A repeat is still the same message as the first. The sentence is made from `last_wrote`, which `reminder_facts` already returns, so there is no database change.
- [ ] Run `npm test` and the three browser files, commit.
- [ ] All checks, push to the branch. With his yes: `main`, then `remind` version 4, then "Send one" on both devices.

### Task 2: Database

**Files:** Create the migration and `tests/db/talk.test.ts`. Modify `src/lib/records.ts`, `src/lib/store/local-store.ts` (`dayId` also for `talk` and `facts`).

**Produces**, with the usual columns, guard, row-level security and "a deleted row is empty":

- `talk`: `kind text` (`first`, `more`, `sunday`), `page smallint`, `question text` (at most 300), `answer text` (at most 15,000), `past boolean`. An empty answer means he left it out, null means he has not been there yet. `past`: he said that the hard words in it are about something long over.
- `facts`: `part text` (`short`, `drives`, `people`, `now`, `strengths`, `going`, `helps`, `talk`), `line text` (at most 300), `more jsonb` (`trigger`, `does`, `truer`, only for `drives`), `sources jsonb` (a list of `Origin`), `mine boolean` (true "That's me", false "Not me", null new), `until date`. Since when is `local_date`.
- `Origin.table` gets `talk` and `app_settings`.
- The talk is over when `app_settings.onboarded_at` is set. The column exists and was never used.

- [ ] Failing tests: another person sees and changes nothing, signed out is refused, a wrong `kind` or `part` is refused, a deleted row must be empty, `records.ts` matches the database. Then the migration, then commit.

### Task 3: The rules for lines and pages

**Files:** Create `src/lib/coach/talk.ts`, `facts.ts`, `tests/unit/coach/talk.test.ts`, `facts.test.ts`.

**Produces:**
- `talkNow({ rows, settings }): { asked: number; open: Talk[]; told: Talk[]; over: boolean }`. `open` is the page he has not finished. The id of a question is `dayId(user, "talk", "first:" + question)`, so the same question is one row on both devices, and two different ones never share a row (changed after the review: with the number as the id, a phone that was offline could wipe an answer).
- `fixedQuestions(rows): string[]`: the next two of the ten that he has not been asked.
- `PARTS`: the eight keys in this order, with their titles from the design.
- `linesOf(facts): Record<Part, { now: Fact[]; before: Fact[] }>`: without "Not me", new ones last.
- `sendable(facts, material): Fact[]`: his own, or with at least one source that may still be sent. `drives` only after "That's me".
- `asFacts(found, texts, had): NewFact[]`: finds each source again with `originOf`. Drops a line without one, one he refused, one that stands there already (`sameThought`), and what is over the limit of its part.
- `reanchor(facts, source, before, after)`: the same quotes in the changed text.
- `orphans(facts, isDeleted)`: lines whose sources are all deleted. A line that he wrote or edited has no source, is his, and is never one of them.

The ten fixed questions, two on a page:
1. What does a normal day look like now, from waking up to sleep?
2. What takes most of your energy?
3. Who matters most to you, and how is it between you?
4. With whom is it hard, and what happens then?
5. How is your body: sleep, food, movement, pain?
6. What do you start again and again, and what makes you stop?
7. When did something hard go well, and what was different then?
8. What do you tell yourself when things go wrong?
9. What do you want to be true in a year, at home and at work?
10. How should someone talk to you when you are stuck?

- [ ] Failing tests, one for every rule above and every line of the review focus that is about lines. Then the code, then commit.

### Task 4: The two requests, and everything he told goes along

**Files:** Modify `asks.ts`, `ask.ts`, `material.ts`, `instructions.ts`, `claude.ts`, `gemini.ts`. Test `ask.test.ts`, `material.test.ts`, `claude.test.ts`, `coach-route.test.ts`, `ask-samples.ts`.

**Produces:**
- `talk`: `{ told: Told[]; left: number; known }` gives `{ questions: string[] }` or danger. No question means that nothing important is missing: the talk is over.
- `profile`: `{ told: Told[]; known }` gives `{ lines: { part, line, more, from: { in: "about" | "told" | "entry"; n: number; words: string } }[] }` or danger. Wrong lines are left out one by one, like the reasons in `week`.
- `Told.past?: true`. Only there, words that sound like danger may pass, on the device and on the server.
- `Known` gets `told?: Told[]` (newest first, up to 60,000 characters), `profile?: { part: Part; line: string; sure: boolean }[]` and `notMe?: string[]` (at most 20). They go with `tough`, `good`, `evening`, `week`, `speed` and `plan`.
- `plan` takes `known?`, and `told` may be empty then.
- `evening` gives up to three `grow` lines, from today's entries only.
- `talk` and `profile` use the stronger model. The device waits 48 and 63 seconds for Claude, 28 for Gemini.

What the instruction for `talk` must say: read everything, not the last answer; name what a question builds on, in his own words; never ask what he has answered; go to what is still thin (people, body, habits, what he believes, what worked before, who he wants to be, what a normal day looks like once this has worked); home as much as work; one thing per question, open, simple words, at most 220 characters; honest, no flattery; no diagnosis.

What the instruction for `profile` must say: only what he said; close to his words; one thing per line, to "you"; a pattern has a trigger, a thought, what he does and a truer thought; copy the source exactly, 3 to 20 words; nothing from `notMe`, also not in other words; an answer marked as past is no danger.

- [ ] Failing tests: every field too long, unknown or missing; a line about a parent only if he wrote about one; an old request without the new fields is accepted; a danger word passes with `past` and is refused without; his whole text and all answers are inside each of the six requests.
- [ ] Then the code, then commit.
- [ ] **A dry run with his real text, on this machine only.** The exact instruction and input go to a fresh Claude helper in this session, not to the paid API, and the result into the private scratch folder. It passes when no question asks for something he has written, at least two of three name what they build on, and home comes up as well as work. Else change the instruction and run it again.

### Task 5: The talk

**Files:** Create `src/features/talk/talk-dialog.tsx`, `past-or-now.tsx`, `tests/e2e/talk.spec.ts`. Modify `src/components/ui/long-text.tsx` (a `ref` with `submit(save)`, so that one "Next" saves up to three boxes), `help-provider.tsx`, `use-coach.ts`, `start-here.tsx`.

- Today shows "Let me get to know you" in place of "Start here": "About ten questions, made from what you have told me. Stop any time and go on later." Halfway: "Go on. 4 of about 10 done."
- The page: "Question 4 to 6 of about 10", up to three boxes, "Leave empty what you don't want to answer.", then "Next" and "That's enough".
- The wait: "Claude is reading all you told it. This can take half a minute.", with "Don't wait", which brings two fixed questions. The next page comes from Claude again.
- Hard words: the text becomes a private entry at once, as today, and help opens. After closing help: "Is this from the past, or is it now?" **"From the past, and I'm safe"** makes it an answer with `past` and removes the private entry. **"It's now"**, or no answer, leaves everything as it is, and the talk goes on another day. If the AI says danger, the same happens with the answers of that page.

- [ ] Failing browser tests in four looks: the talk goes on on the other device; three boxes and one "Next"; an empty box; "That's enough"; no AI; a slow AI; hard words with each of the two answers, and with the app closed in between; a saved text means no open page.
- [ ] Then the code, then commit.

### Task 6: My profile

**Files:** Create `src/features/growth/profile.tsx`, `profile-page.tsx`, `told-list.tsx`, `tests/e2e/profile.spec.ts`. Modify `growth-screen.tsx`, `speed.tsx` (saving his text calls `reanchor`), `src/components/shell/` (the place that removes `orphans` after a sync).

- Growth, right after "Your week": "My profile", the lines "In short", "5 new lines to look at", and "Open".
- The page: eight parts with a thin line between them. A new line has "That's me" and "Not me" right below it, and each part with new lines has "All of this is me". A tap on a line shows his own words with their date, and "Edit", "No longer true", "Delete".
- An edited line is his: no source, never changed by the AI. "No longer true" moves it under "Before", with its months.
- "Add a line" in every part. "Tell me more" at the top: an empty box, saved in `talk` as `more`, then new lines from it.
- "What you told me": his text and every answer, newest first, each to edit or delete.
- The old section "What drives me" shows only while the profile has nothing in that part. It goes with 2c.

- [ ] Failing browser tests in four looks: every button above; a deleted answer takes its line along, also when it was deleted on the other device; an entry that is kept here later leaves the line visible and out of the next request; half of the sources are wrong; nothing found and "Try again"; everything is covered by the eye.
- [ ] Then the code, then commit.

### Task 7: The plan comes from the talk

**Files:** Modify `setup.tsx`, `src/lib/store/setup.ts`, `sprint-card.tsx`. Test `sprint.spec.ts`, `areas.spec.ts`, `growth.spec.ts`.

- After the profile: "Make my 30 days", then the four sliders, then the plan. The three old questions are gone. After 30 days the next plan starts at the sliders, without a new talk.
- Without an AI he picks up to three patterns as today. The first guess comes from his answers.

- [ ] Failing tests, then the code, then commit.

### Task 8: The profile grows with the evening

**Files:** Modify `use-ask-card.ts`, `use-fresh-card.ts`, `src/lib/coach/facts.ts`. Test `morning.spec.ts`, `facts.test.ts`.

- The evening's `grow` lines are saved as new, with the ids `dayId(user, "facts", date + ":" + 0..2)`, and taken off the answer before it goes on the card. When the morning asks once more, there are still three at most.

- [ ] Failing tests: two devices, one evening, one set of lines; an old copy's answer without `grow`. Then the code, then commit.

### Task 9: Words and checks

- `src/lib/guide.ts`, "My copy" (the talk and the profile), `CLAUDE.md` (nine requests, the profile, past or now), the design (the six changes above), the roadmap.
- [ ] All checks from `CLAUDE.md`, pictures looked at in four looks, one fresh review, one round of fixes, push to the branch, handoff file.
- [ ] With his yes: the two tables. Then, with his yes: `main`.
- [ ] He does the first talk. If the first page of questions is generic, he says so before he goes on: the answers stay, and only the instruction changes.

## How we know it works

- He says "That's me" to at least eight of the first ten new lines.
- He finishes the talk within three days. If not, it is too long, and we shorten it before 2c.
