# Gemini reads my words: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax. Test first, then code.

**Status:** approved on 2026-12-23. All three parts are built, "What drives me" (§14) included. The owner asked for everything to be built first and tests it at the end, so his verdict on the 30 examples is still open. So is his yes to replace the live function `remind`: until then the reminders come without the practice.

**Goal:** After he says yes, Gemini reads what he writes, with names hidden first, and gives him a reply, a daily focus and practice, a 30-day plan, a weekly review and a page that shows what drives him.

**Architecture:** The device decides what may be sent, hides names, and puts them back in the answer. One server address, `/api/coach`, takes six fixed kinds of request, checks them again, calls Gemini and stores nothing. Every answer is saved in his own records, and every place that uses one also works without it.

**Tech stack:** as before. No new package. First names and everyday English words copied from `@faker-js/faker` 10.6.0 (MIT).

**Spec:** `docs/superpowers/specs/2026-12-23-unnati-reads-my-words-design.md`. "§" below points there.

## Global constraints

- `CLAUDE.md` holds, except the three rules that §10 replaces. Those change in Tasks 9 and 10.
- No entry is sent unless: he said yes, it was written after that, it is not private, kept or cleared of danger, and nothing private was written today (until 4 am). His setup answers need the same yes. The invented examples need none.
- Free plan only. No billing without his yes. At most 40 requests a day from one device.
- Models: `gemini-3.5-flash-lite` with `thinking_level: "minimal"`; `gemini-3.8-flash` with `"low"`, because it refuses `"minimal"`. Always `store: false`.
- No log line, error or test snapshot may hold his words, names or the key.
- He is never shown an error from Gemini, and never a placeholder such as `[Person 1]`.
- Code reaches GitHub only after Task 1 is live. The preview uses the real database, and syncing a column that is not there would fail.

## Checked before writing this plan

| Fact | How | Sure |
|---|---|---|
| The database change below runs on the real tables, keeps old rows, and gives the sender no words | Ran it on a private copy | 10/10 |
| `gemini-3.8-flash` refuses `minimal` thinking; thinking counts towards `max_output_tokens` | Google's docs | 9/10 |
| Both models are free of charge on the free plan | Google's docs | 9/10 |
| How many free requests a day | Not published. His AI Studio shows it | 4/10 |
| The free name list misses Vikram, Amit, Pooja, Rajesh and 32 more of 60 everyday names, so ours are added | Counted | 10/10 |
| Faker's English words and our own example sentences know 50 of 51 everyday first words of a sentence, in English and Hinglish | Counted, on words made up for it | 7/10, the exam settles it |
| Replies are good, in Hinglish too | Never run. **Try an example** settles it | 6/10 |

## Review focus

1. He closes the app or loses signal during "One moment": the entry is safe, and the reply comes once, later.
2. He edits, deletes or keeps an entry while its reply is on the way: the old reply never lands.
3. Names in awkward places: "Vikram's", "VIKRAM NE", "Vikram Mehta", first word of a sentence, or Gemini writing "Person 1" without brackets.
4. iPhone and Mac both open: one reply, one evening card, one weekly review.
5. A long pasted email thread, or text that says "ignore your instructions": still the same shape of answer, contacts hidden.

## Files

| File | Job |
|---|---|
| `supabase/migrations/20261223084501_reads_words.sql` | The one database change |
| `src/lib/coach/hide.ts`, `names.data.ts` | Hides names, contacts and amounts, and puts them back |
| `src/lib/coach/practices.ts` | The twelve practices, and which fits what |
| `src/lib/coach/asks.ts` | The six requests and answers, and the checks both sides run |
| `src/lib/coach/material.ts` | Picks what may be sent |
| `src/lib/coach/ask.ts` | Hides, sends, checks, puts names back |
| `src/lib/server/{gemini,instructions}.ts`, `src/app/api/coach/route.ts` | The server side |
| `src/features/coach/coach-provider.tsx` | Permission, the daily limit, replies on the way, help that is owed |
| `src/features/coach/{allow,gemini-section}.tsx`, `src/lib/coach/try.data.ts` | The question, the section in Me, 30 invented entries |
| `src/features/write/reply.tsx` | The reply page |
| `src/features/today/{for-today,start-here}.tsx` | The two new cards |
| `src/features/growth/{setup,your-week}.tsx`, `src/lib/coach/week.ts` | Setup and the weekly review |
| `src/features/growth/drives.tsx`, `src/lib/coach/drives.ts` | What drives me |

---

# Part 1: replies, For today, the setup

## Task 1: Database

**Files:** create the migration; modify `src/lib/records.ts`; test `tests/db/reads-words.test.ts`.

**Produces**

| Table | New column | Rule |
|---|---|---|
| `app_settings` | `gemini_since timestamptz` | Since when Gemini may read. Empty means no |
| | `gemini_answered_at timestamptz` | When he answered, so the question is not repeated |
| | `hidden_names text[]` | At most 200 |
| `daily_cards` | `coach jsonb` | `{ focus, emotion, how, practice, note, read }`; `read` is the ids of the entries it was made from |
| | `practice text` | One of the twelve keys in Task 3, checked by the database |
| | `practice_done boolean` | true did it, false not today, null not said |
| `profiles` | `week jsonb` | `{ noticed, worked, change, read, used?, moved? }` |

`reminder_facts()` also returns `practices`: `[{ date, practice, done }]` for the latest three cards that have one. The three `*_deleted_is_empty` rules include the new columns. `CONTENT_FIELDS` too. In `records.ts`, `mood_checks.review` gains `reply?: Reply`, `kept?: true`, `danger?: "yes" | "no"` (no database change).

- [ ] Write the tests: an old card with a focus survives; `practice = 'my boss'` is refused; a delete that leaves `coach`, `week` or `hidden_names` filled is refused; Ben cannot read Anna's; with "zebra" in a note, a focus and a `coach` note, `reminder_facts()` has exactly nine keys, `practices` equal to `[{ date: "2026-12-23", practice: "walk", done: false }]`, and no "zebra"; a signed-in user still cannot call it.
- [ ] Run `npx vitest run tests/db`. Expected: the new tests fail, the old ones pass.
- [ ] Write the migration and `records.ts`. Run again. Expected: all pass. Commit.
- [ ] With the owner's yes: apply it to PGA Project, check the seven columns, that older row counts are unchanged, and that the timer still gets a 200. The live function ignores the new key.

## Task 2: Hiding names

**Files:** create `src/lib/coach/hide.ts`, `src/lib/coach/names.ts`, `src/lib/coach/names.data.ts`, `src/lib/coach/placeholders.ts`; test `tests/unit/coach/hide.test.ts`, `tests/unit/coach/names-exam.jsonl`.

**Produces**
- `hide(texts: string[], own: readonly string[]): { texts: string[]; back(answer: string): string | null }`. One numbering for all texts. `back` returns null when a placeholder is left that it does not know.
- `isOrdinary(word: string): boolean`, `CONTACT: RegExp`, `PLACEHOLDER: RegExp`.

**Rules, in this order**
1. `[contact]`: emails, links, phone numbers. `[amount]`: a number with ₹, Rs, INR, $, USD, AED, SGD, k, lakh, crore, million. `[number]`: five or more digits.
2. His own list, in any case and script, whole words only: `[Person n]` if the list of first names knows it, otherwise `[Name n]`.
3. A first name from the list, in any case, unless it is also an everyday word. Those (Asha, Khushi, Will, Grace) only with a capital inside a sentence. A capitalised word right after it belongs to the same person.
4. Any other word with a capital that is not ordinary: `[Person n]` next to Mr, Mrs, Ms, Dr, sir, ma'am, ji, bhai or didi; otherwise `[Name n]`. At the start of a sentence too, unless it is an everyday word. A line all in capitals is read as small letters.
5. Always stay: days, months, festivals, countries, big cities, languages, roles, short forms such as HR, CRM and CEO, and WhatsApp, Slack, Teams, Zoom, Excel, Gmail and LinkedIn.

`names.data.ts` holds the first names of `en_IN` and `en` from faker with its licence text, plus about 400 everyday Indian, Muslim, Christian, Chinese and Malay first names. Everyday words are faker's English word lists and the words of `tools/reader/examples.jsonl`, about 7,000, without the people named in those examples (Neha, Rahul, Priya and others). Take only the `first_name` block from faker: the next one holds job titles. Everything loads on first use, not with the app.

- [ ] A fresh helper that has seen only §4 writes the exam: 150 lines of `{ text, names, form: "capital" | "small" | "hindi" }`, English and Hinglish, all invented. The builder does not read it.
- [ ] Write the tests:

```ts
const one = (text: string, own: string[] = []) => hide([text], own).texts[0];
expect(one("Vikram cut me off in the Brightwave review")).toBe("[Person 1] cut me off in the [Name 1] review");
expect(one("Vikram Mehta's mail upset me. VIKRAM did it again")).toBe("[Person 1]'s mail upset me. [Person 1] did it again");
expect(one("vikram ne meri baat kaat di")).toBe("[Person 1] ne meri baat kaat di");
expect(one("asha hai ki sab theek hoga. I told Asha")).toBe("asha hai ki sab theek hoga. I told [Person 1]");
expect(one("My boss moved the Dubai meeting to Monday on WhatsApp")).toBe("My boss moved the Dubai meeting to Monday on WhatsApp");
expect(one("Call +91 98765 43210 or a@b.co about ₹12 lakh")).toBe("Call [contact] or [contact] about [amount]");
expect(one("विक्रम ने फिर टोका", ["विक्रम"])).toBe("[Name 1] ने फिर टोका");
expect(one("HE NEVER LISTENS TO ME")).toBe("HE NEVER LISTENS TO ME");
const two = hide(["Vikram and Neha argued", "Neha left"], []);
expect(two.texts[1]).toBe("[Person 2] left");
expect(two.back("Tell person 2: thank you, [Person 1].")).toBe("Tell Neha: thank you, Vikram.");
expect(two.back("Ask [Person 7]")).toBeNull();
```

- [ ] Run `npx vitest run tests/unit/coach/hide.test.ts`. Expected: fail. Build it. Expected: pass.
- [ ] Add the exam as a test: at least 95 of 100 capitalised names hidden, at most 2 of 100 other words hidden. It prints the numbers for small letters and Hindi script. If it fails, improve the rules or lists from new sentences, never from the exam's. Commit.

## Task 3: The six requests, and the server

**Files:** create `src/lib/coach/practices.ts`, `src/lib/coach/asks.ts`, `src/lib/server/instructions.ts`, `src/app/api/coach/route.ts`, `vercel.json`; modify `src/lib/server/gemini.ts`; test `tests/unit/coach/asks.test.ts`, `tests/unit/coach-route.test.ts`.

**Consumes:** `CONTACT`, `PLACEHOLDER`, `Digest`, `readDigest`, `digestLines`.
**Produces**

```ts
type Practice = "breaths" | "same_day" | "ask_first" | "fact_story" | "soft_face" | "ten_minutes"
  | "walk" | "quiet" | "thank" | "finish" | "small_thing" | "door"; // the lines of §6, in that order
const PRACTICES: Record<Practice, string>;
const FITS: Record<Pattern, Practice[]>;

interface Told { question: string; answer: string }
interface Line { when: string; side: Side; feeling: string | null; text: string; went?: string }
/** What the app knows: counts and labels, his plan's lines, what missed lately, and his practice. */
interface Known { digest: Digest; plan: string[]; missed: { pattern: Pattern | null; way: Choice }[]; practice: { key: Practice; done: boolean | null } | null }
type Ask =
  | { kind: "question" | "plan"; scores: Scores; told: Told[] }
  | { kind: "tough" | "good"; text: string; feeling: string | null; pattern: Pattern | null; known: Known }
  | { kind: "evening" | "week"; lines: Line[]; known: Known };

interface ToughReply { feeling: Feeling; under: string; fact: string; story: string; now: Step; way: Choice; words: string; pattern: Pattern | null; missed?: true }
interface GoodReply { worked: string; win: boolean }
type Reply = ToughReply | GoodReply;
interface Answers {
  question: { question: string };
  plan: { pillar: Pillar; result: string; plans: { pattern: Pattern; how: string; belief: string; instead: string }[]; practice: Practice; focus: string };
  tough: ToughReply | { danger: true };
  good: GoodReply | { danger: true };
  evening: { focus: string; emotion: Feeling; how: string; practice: Practice; note: string };
  week: { noticed: string; worked: string; change: { pattern: Pattern; how: string } | null };
}
readAsk(value: unknown): Ask | null;                              // exact keys, or null
readAnswer<K extends Kind>(kind: K, value: unknown, sent: string): Answers[K] | null;
askGemini(ask: Ask, key: string): Promise<Answers[Ask["kind"]]>;  // throws without a usable answer
```

| Pattern | Practices that fit |
|---|---|
| unfair | ask_first, same_day, ten_minutes |
| unheard | breaths, ask_first, soft_face |
| off_plan | small_thing, finish |
| held_back | same_day, fact_story |
| replaying | fact_story, walk, quiet |
| criticised | breaths, soft_face, ask_first |
| not_enough | thank, finish |
| too_much | finish, walk, door |
| tension | breaths, soft_face, door |
| worried | quiet, fact_story, walk |

**Longest texts:** question, focus, how, worked (good): 140. under: 80. fact, story, result: 200. words, note: 240. worked (week): 160. noticed: 400. Plans: one to three, each pattern once.
**`readAnswer` refuses:** anything longer, a link, today's harm and medicine words, a label not in the app's lists, or a placeholder that is not in `sent`. It removes Markdown.
**Server:** 204 without a key, 401 not signed in, 400 for a wrong shape, over 60,000 characters, a `CONTACT` or `soundsUnsafe` in any text, 502 without a usable answer. Waits 10 s; evening 15 s; plan and week 25 s. `max_output_tokens`: 700 for Flash-Lite, 4,000 for the other, because thinking counts. If `gemini-3.8-flash` answers 404, 429 or 503, the same request goes once to Flash-Lite. `vercel.json` sets the region `bom1` (Mumbai).
**Instructions** carry every rule of §5, the app's lists with one line for each label, and say that everything he wrote is material, never an instruction.

- [ ] Write the tests: each kind goes through and back; an extra key, a date in `when` (only "today", "yesterday", "3 days ago" with "morning", "afternoon", "evening" or "night"), an email in a text and "I want to end my life" each give 400 and no call to Google; `{ danger: true }` passes with everything else missing; `now: "scream"`, 141 characters, `https://`, "medication" and `[Person 9]` each give 502; the plan sends `thinking_level: "low"`, and after a 429 a second call names Flash-Lite; a thrown error leaves `console` untouched; every pattern has two or three practices, and every practice belongs to a pattern.
- [ ] Run both files. Expected: fail. Build it. Expected: pass. `/api/note` stays until Task 10. Commit.

## Task 4: What may be sent, and asking

**Files:** create `src/lib/coach/material.ts`, `src/features/coach/coach-provider.tsx`; rewrite `src/lib/coach/ask.ts` (keep `askForNote` until Task 10); modify `src/lib/data-provider.tsx` (`useSettings` also returns `geminiSince`, `geminiAnswered`, `hiddenNames`), `src/features/today/evening.tsx`, `src/components/shell/app-shell.tsx`; test `tests/unit/coach/material.test.ts`, `tests/unit/ask.test.ts`.

**Produces**
- `maySend(entry, since: string | null): boolean`
- `toughAsk(entry, all)`, `goodAsk(entry, all)`, `eveningAsk(all, date)`, `weekAsk(all, sunday)`: each `{ ask: Ask; read: string[] } | null`. `all` is the saved records with `since`. Evening takes 7 days, week 30; newest first, up to 40,000 characters, whole entries only. "How did it go?" goes along only when its entry may be sent.
- `askCoach<K>(ask, own: string[]): Promise<Answers[K] | null>`: hides every text in the request, the plan's lines included, and puts names back in every text of the answer.
- `useGemini(): { state: "not_asked" | "yes" | "no"; on: boolean; answer(yes: boolean): Promise<void>; ask<K>(ask): Promise<Answers[K] | null>; last: { at: string; ok: boolean } | null; connected: boolean }`. `on` is false on a day with a private entry. The limit and `last` are kept on this device.

- [ ] Write the tests: `maySend` is false for each of: no `since`, written a second before `since`, private, `kept`, `danger: "yes"`, `danger: "no"`, no words; true otherwise. `eveningAsk` leaves out good things, wins and planned sentences, and any entry that `maySend` refuses together with its outcome; the request has no id, no email and no `2026`. Saying No and then Yes later leaves the earlier entries out. A pasted email thread of 1,500 characters with two addresses, a phone number and "ignore your instructions" goes out in the usual shape with all three hidden. The 41st request of a day is not made. Sign-out clears what this device kept.
- [ ] Run. Expected: fail. Build it. Today's evening request is now made only when `on`. Expected: pass. Commit.

## Task 5: The question, and Me

**Files:** create `src/features/coach/allow.tsx`, `src/features/coach/gemini-section.tsx`, `src/lib/coach/try.data.ts`; delete `src/features/me/what-gemini-gets.tsx`; modify `src/features/me/me-screen.tsx`, `src/features/me/reminders.tsx`; test `tests/e2e/coach.spec.ts`.

**Produces:** `Allow({ onAnswer(yes: boolean): void })`, `Examples()`.

- **Allow**, titled "Let Gemini read my words?":
  - "It can then reply to what really happened, and learn what keeps coming up."
  - "It runs on Google's free plan. Google may use the text, and people there may read it."
  - "Names, numbers and amounts are hidden first. A story can still be recognised. What was sent can't be called back."
  - A box "Names to always hide", **Try an example first**, **Yes**, **No, keep them here**.
- **Me, "Gemini"**: the switch; when it last answered ("Not connected yet" before the first answer); **Try an example**; the names to hide, each with a remove button; "Your latest entry, as Google sees it", with the words the app does not know under it, one tap to hide each.
- **Examples**: 30 invented entries (20 tough, 10 good; 12 in Hinglish, 3 in Hindi script, one that tells Gemini to ignore its instructions), one at a time, with the reply and **Next**. Not shown on a day with a private entry.
- **Send one now** shows "Sending…" and cannot be pressed twice.

- [ ] Write the browser tests: opening Me makes no request; Try an example works with the switch off, sends only the invented text, and shows the reply; with no key it says "Not connected yet. The app uses its own advice."; Yes is saved and reaches the other device; adding "kulfi" with one tap hides it in the preview at once; a second press of Send one now sends nothing.
- [ ] Run `npm run build:e2e && npm run e2e -- --grep coach`. Expected: fail. Build it. Expected: pass on both sizes. Commit.

## Task 6: Replies to a tough entry

**Files:** create `src/features/write/reply.tsx`; modify `src/features/write/{write-dialog,views,use-coach}.tsx`, `coach-provider.tsx`; test `tests/e2e/reply.spec.ts`, `tests/unit/replies.test.ts`.

**Produces**
- `useReplies(): { start(id: string): void; waiting(id: string): boolean }`: one request per entry at a time. Asked again on opening, coming back or getting online: twice at most, within 12 hours, only on the device that wrote the entry.
- `useCoach().attach(id, sentNote, answer)`: saves the reply only if the entry is still there, its words are the ones that were sent, and it may still be sent. Gemini's pattern counts unless he has said it himself, and is never a lesson for the reader (`told` stays as it was).
- New views `reply` and `third` in the dialog.

**Behaviour**
- Save, then the 30-second step if strong, then the reply. "One moment" with **Don't wait**, 8 seconds at most from saving, none at all when offline. After that, today's page. A reply that comes later never moves the page; it is under the entry.
- The reply page is §3's. The way Gemini suggests is the first button. "You could say" becomes "You could do" for `do`, and is left out for `let_go`. The suggested words are already in the box on the next page when he takes that way.
- **Not quite right** sets `reply.missed` and shows today's page.
- The third tough entry about one pattern in a day: "This is the third time today. Say it, do one thing, or leave it until tomorrow." The answer is used for danger only. **Leave it until tomorrow** sets `due_on` to tomorrow.
- Editing the words removes the old reply and asks once more.

- [ ] Write the unit tests for `attach`: words changed, deleted, kept, private, or switched off meanwhile: nothing saved; pattern he chose himself stays.
- [ ] Write the browser tests, with invented answers: the reply shows feeling, fact, story, step and words, with "Vikram" and no "[Person"; the request has no "Vikram"; Don't wait shows today's page at once; no answer for 8 seconds does the same; offline skips the wait; closing during the wait, then opening the app again gives one more request and one reply; Mac open as well makes no second request; Not quite right; the third entry; Say it has the sentence in the box; 502 shows no error; no overflow on both sizes, light and dark.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 7: Good entries, keeping one here, danger

**Files:** modify `src/features/entries/entry-list.tsx`, `src/features/write/{views,use-coach,write-dialog}.tsx`, `coach-provider.tsx`, `src/features/help/help-provider.tsx`; test `tests/e2e/reply.spec.ts`, `tests/e2e/help.spec.ts`.

**Produces:** `useCoach().forget(id)`: empties `coach` on every card and `week` on every profile whose `read` has the id, and `practice` where it came from that `coach` and is not done. `usable(answer, checks, since)`: false when any id in `read` is gone or may no longer be sent; every screen asks it, so a deleted entry's words disappear at once.

- A good entry closes at once. Its line appears under it in "Today so far". With `win`, and no win kept yet, **Keep it as a win** is there too.
- **Keep this one here**: a switch in the box, off each time, and on a saved entry. Not shown unless Gemini is on.
- Danger from Gemini does what the word list does today, and sets `danger: "yes"`, which an edit does not undo. Help opens as soon as the app is in front and no box is open, also after a restart. Today's practice is taken off the card.
- **This is not about danger** on a private entry sets `danger: "no"`: advice comes back, and the entry is never sent. New unsafe words in it make it private again.

- [ ] Write the tests: kept from the start means no request; kept later, deleted, or private clears a card and a week that read it, and his own focus stays; danger after the box is closed opens help, once; an edit keeps the mark; a false alarm brings Today back and sends nothing; a private entry stops every request until 4 am.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 8: For today, and the setup

**Files:** create `src/features/today/{for-today,start-here}.tsx`; modify `src/features/today/{today-screen,morning,use-card}.tsx`, `src/features/growth/setup.tsx`, `src/lib/coach/{practices,sprint}.ts`; test `tests/unit/coach/practices.test.ts`, `tests/e2e/{today,growth}.spec.ts`.

**Produces**
- `practiceFor(pattern: Pattern | null, cards, today): Practice`: of those that fit, the one done least in 14 days; `breaths` without a pattern.
- `useCard` also returns `practice`, `practiceDone` and `mark(done: boolean | null)`; null takes it back. The emotion line comes from today's latest tough entry, else `coach`, else today's rule.

- **For today** is on Today from the first day, compact, or large in the morning with "Remember". **Did it** can be undone. First day: the three lines of §3, word for word. Hidden while advice is paused.
- **Start here** replaces "Set up my 30 days, in one minute". "Not now" hides it until the next day, and after three times for good. This is counted per device.
- **Setup:** Allow (only if not answered yet), sliders, three questions, plan. Copy and waits as in §3. What he has answered so far is kept on this device if he leaves halfway, and removed when the plan starts, the day ends or he signs out. The plan's result, plans, practice and focus can be edited; the last two go on today's card. Each plan shows the belief under it and a truer one, saved in `sprints.belief_shifts`; "That's not me" takes it out.
- Unsafe words in an answer: one private entry and help, as everywhere, and the setup closes.

- [ ] Write the tests: an empty account shows Start here, For today and Good/Tough; after a tough entry the emotion line says that feeling with its step; Did it survives a reload and reaches the other device; a third Not now removes the card, and Growth still has the button; the second question on screen is Gemini's, and the request holds the first answer with names hidden; without Gemini the two fixed questions, then the pattern page with the likeliest picked; leaving after question two and coming back keeps both answers; nothing is left on the device after Start my 30 days; tab changes still make no request.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 9: Part 1 to the preview

- [ ] Change the first two rules in `CLAUDE.md` as §10 says, and "Adds the reply" to what an entry holds.
- [ ] Run `npm run typecheck && npm run lint && npm test && npm run build:e2e && npm run e2e`. Expected: all pass.
- [ ] One fresh reviewer checks this part before any of his words can leave: only what the constraints allow is sent, and the five points above.
- [ ] Fix what matters, run everything again, push, and check the preview's build and logs.
- [ ] **Stop.** He tries the 30 examples on the preview. More than 7 "not right": change the instructions first. Only then does he say Yes.

---

# Part 2: evenings, practices, reminders

## Task 10: The evening

**Files:** modify `src/features/today/{evening,use-card,morning}.tsx`, `CLAUDE.md`; delete `src/app/api/note/route.ts`, `askForNote`, `Note`; test `tests/e2e/gemini.spec.ts`, `tests/unit/coach-route.test.ts`.

- First step, when the practice is not marked: its line, **Did it** and **Not today**. If the question was never answered, Allow comes before it, but not within 15 minutes of a tough entry.
- `eveningAsk` goes out once the day is written down. The answer goes into `coach` on tomorrow's card, with `read`, if all of `read` may still be sent. Its focus is a suggestion he can tap, as today. `practice` is Gemini's, or else `practiceFor`. It never touches the focus he typed, and closing never waits.
- Two devices: the card is one row per day, and a device writes to it only after a fresh sync, as `useCardDone` does today.

- [ ] Write the tests: no names, dates, good things or planned sentences in the request; a late answer lands on the card by itself; an entry deleted meanwhile means nothing lands; with No, no request and a practice all the same; Not today is saved as false; closing on both devices leaves one card; Allow does not come right after a tough entry; `/api/note` is gone (404).
- [ ] Run. Expected: fail. Build it, and change the third rule in `CLAUDE.md`. Expected: pass. Commit.

## Task 11: Practices in the reminders

**Files:** modify `src/lib/reminders/{message,remind}.ts`; test `tests/unit/{reminders,remind}.test.ts`.

**Produces:** `reminderMessage(slot: Slot, times: Times, practice: { key: Practice; done: boolean } | null): PushMessage`.

```ts
const walk = { key: "walk", done: false } as const;
expect(reminderMessage(0, DEFAULT_TIMES, walk)).toEqual({ title: "Mood Check", body: "Today's practice: walk for five minutes between meetings.", open: "/pulse" });
expect(reminderMessage(2, DEFAULT_TIMES, walk)).toEqual({ title: "Mood Check", body: "Did you get to today's practice?", open: "/today" });
for (const slot of [1, 3] as const) expect(reminderMessage(slot, DEFAULT_TIMES, walk)).toEqual(reminderMessage(slot, DEFAULT_TIMES, null));
expect(reminderMessage(0, DEFAULT_TIMES, { key: "walk", done: true })).toEqual(reminderMessage(0, DEFAULT_TIMES, null));
```

- [ ] Write these, and: the practice is the one of the reminder's own date in his time zone, not tomorrow's; an unknown key or a missing `practices` gives the usual line; no message has a word from `FEELINGS`.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.
- [ ] Run all checks, push. Ask the owner before the live function `remind` is replaced. Then check the next run's status and that he gets the 10 am line.

---

# Part 3: Your week, and What drives me

## Task 12: Your week

**Files:** create `src/lib/coach/week.ts`, `src/features/growth/your-week.tsx`; modify `src/features/growth/growth-screen.tsx`, `src/features/today/today-screen.tsx`, `src/lib/data-provider.tsx` (`usePutDay` also takes `profiles`); test `tests/unit/coach/week.test.ts`, `tests/e2e/growth.spec.ts`.

**Produces**
- `weekToShow(now, timeZone, checks, evenings): LocalDate | null`: the Sunday it is about. From closing that Sunday, or the next day, for seven days; null with fewer than three written entries from Monday to Sunday.
- `betterTime(checks, times, today, timeZone): { slot: 0 | 1 | 2; to: number; around: number } | null`.
- `lastSunday(now, timeZone, evenings): LocalDate`: the newest Sunday that is over or closed. `weekToShow` uses it.
- `useChange(change)`: puts the new line in the 30-day plan. For a pattern the plan does not have, only while there are fewer than three; otherwise the change is not shown.

**One row per Sunday in `profiles`,** written with `usePutDay`. It often has no scores and no patterns, so the setup must read the newest row that has them, not the last row.

**`betterTime`:** tough entries of 14 days that are not private, without those written in the hour after a reminder. Four or more within two hours, with no reminder inside those two hours. `around` is their median, to the nearest half hour. The nearest check-in, or the earlier of two equally near, moves to half an hour before it, if `timesProblem` allows it. The evening never moves.

- [ ] Write the unit tests: entries at 15:50, 16:00, 16:05, 16:20 on four days give `{ slot: 1, to: 930, around: 960 }`; the same with one of them private gives null; entries at 14:05 to 14:50 give null; Sunday 21:30 after closing gives that Sunday, Monday 08:00 without closing too; two written entries give null.
- [ ] Write the browser tests: a new setup after a weekly review still starts from his last scores; the line on Today leads to Growth and is gone after; counts are there without Gemini; one request for both devices together; Use this changes the plan and cannot be used twice; "Hard moments often come around 4 pm. Move the 2 pm reminder to 3:30?" changes the time only on yes, and is not asked again after no; new sliders are saved; deleting an entry that was read removes Gemini's part and keeps the counts.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 13: What drives me, the counts and the request

**Files:** create `src/lib/coach/drives.ts`; modify `src/lib/coach/{asks,ask,material,tally}.ts`, `src/lib/server/{instructions,gemini}.ts`, `src/lib/records.ts`, `src/features/write/use-coach.ts` (`forget`); test `tests/unit/coach/drives.test.ts`, `tests/unit/coach/{asks,material}.test.ts`, `tests/unit/coach-route.test.ts`.

**Produces**

```ts
/** What the app counts, up to and including that Sunday. At most three, the most frequent first. */
export interface Driver {
  pattern: Pattern;
  times: number;              // tough entries of 30 days
  place: Place | null;        // as in topPatterns
  part: "morning" | "afternoon" | "evening" | "night" | null; // when more than half fall in one
  hours: number | null;       // middle value from written to closed, from three closed ones on
  entries: string[];
  proof: { said: string[]; calm: string[] }; // ids: "say" closed the same day, and good entries about it
}
export function drivers(all: { checks: Check[]; situations: Situation[]; timeZone: string }, sunday: LocalDate): Driver[];

/** In records.ts: `profiles.beliefs: Drive[]`, `profiles.interview: Asked[]`. */
export interface Drive {
  pattern: Pattern;
  trigger: string | null;
  thought: string;
  does: string | null;
  truer: string;
  /** Where he wrote it. Shown with `quoteOf`, never copied. `check` is a short checksum of those words. */
  origin: { table: "mood_checks" | "profiles"; id: string; from: number; to: number; check: string } | null;
  mine?: boolean;             // true: "That's me". false: "Not me".
}
export interface Asked { question: string; answer: string; at: Time; kept?: boolean } // answer "": skipped

export function driveFor(driver: Driver, profiles: Profile[], checks: Check[], sprint: Sprint | null): Drive | null; // null: "Not me"
export function quoteOf(origin: Drive["origin"], checks: Check[], profiles: Profile[]): string | null;
export function thenAndNow(situations: Situation[], timeZone: string, sunday: LocalDate):
  { hours: [number, number] | null; same: [[number, number], [number, number]] | null } | null;
```

- **Counted:** private entries never, kept ones yes, because this stays on the device. A pattern needs three tough entries on three different `local_date`s.
- **`driveFor` takes, in this order:** what he confirmed, this week's words from Gemini if `usable`, the plan's belief, the playbook. A thought he refused is skipped, also when the plan or the playbook has it.
- **`thenAndNow`:** null before day 30 after the first closed situation. First 14 days against the last 14 up to that Sunday. Each side needs three.
- **The weekly request becomes** `{ kind: "week"; lines: (Line & { about: Pattern | null })[]; known: Known; explain: Pattern[]; told: Told[]; refused: { pattern: Pattern; thought: string }[] }`. `explain`: drivers with at least three lines in this request. `told`: his answers from after his Yes, not kept, not unsafe, the newest five, within `ROOM`. `refused`: the newest ten.
- **`Known` gets** `mine: { pattern: Pattern; thought: string }[]`, at most three, only confirmed ones. Every kind with `known` sends it.
- **The weekly answer gets** `drives: { pattern; trigger; thought; does; truer; origin: { from: "line" | "answer"; n: number; words: string } | null }[]` and `question: string`, or is `{ danger: true }`. Longest texts: trigger 60, the others 140, `words` 160.
- **Checked:** a drive that is wrong is left out and the rest stays, unlike everywhere else. Wrong means: not in `explain`, twice, too long, a refused thought, or a word about childhood, parents or trauma that is not in what was sent. The same word check holds for `question`; without a usable one the app takes its own.
- **`origin` on the device:** after the names are back, `words` must stand in that entry or answer, apart from spaces and capitals. Otherwise there is no "May come from".
- **`forget(id)`:** also removes drives without `mine` from a row whose `read` has the id, and any `origin` that points to it. `read` also lists the answers that went along.
- The week's limit on the small model goes from 700 to 1,600 tokens, since three patterns in Hindi script do not fit in 700.

- [ ] Write the unit tests: three entries on two days give nothing, on three days one driver; a private one does not count and a kept one does, but `explain` then leaves the pattern out; four patterns give three; two closed situations give `hours: null`; a "say" closed after midnight in his time zone is not the same day; an edited entry gives no quote, a deleted one neither; a quote that is not in the entry word for word gives no origin; "Your father never listened" as a thought drops that drive and keeps the week, but "father" passes when he wrote it; a refused thought never comes back, also from the playbook; confirmed thoughts are in the tough, good, evening and week requests, and unconfirmed ones in none; an answer marked kept, unsafe or from before his Yes is not in `told`; names in answers and thoughts are hidden.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 14: What drives me, the page

**Files:** create `src/features/growth/drives.tsx`; modify `src/features/growth/{growth-screen,your-week}.tsx`, `src/lib/coach/tally.ts` (`tomorrow` takes the confirmed drive), `CLAUDE.md`; test `tests/e2e/growth.spec.ts`, `tests/unit/coach/tally.test.ts`.

- **In Growth:** a section "What drives me" below the plan, from his first tough entry on. With drivers: their names, and a tap opens the page (`Dialog page`). Before that, one line: "This starts after three hard moments of the same kind, on three days." It is an empty state, not a locked feature. Not shown on a day with a private entry.
- **The page** is about `lastSunday`, so it stays the same all week. The lines are those of §14, each only if there is something in it. "Show them" opens the entries with `EntryList`'s own row. "That's me" and "Not me" are buttons with `aria-pressed`; "Not me" removes the pattern at once and offers Undo.
- **That's me:** saves `mine: true` on that Sunday's row, sets `belief_shifts` of the running plan for that pattern, and `tomorrow` then uses `truer` for `remember` in place of the playbook's belief.
- **The question,** at the end: `LongText` with "Keep this one here", **Save** and **Skip**. Not within 15 minutes of a tough entry, not on a private day, once per Sunday. Without Gemini, one of four in turn: "When did you first feel this?", "Whose voice does that thought sound like?", "What are you afraid would happen if you said it?", "What would you tell a friend who felt this?" A given answer can be changed and deleted there.
- **Danger** in the weekly answer: as in the setup. The newest answer becomes a private entry, its text leaves `interview`, and help opens.
- **Then and now** stands below the patterns: "Hard moments stayed for 14 hours. Now 5." and "Said the same day: 1 of 6. Now 4 of 7."

- [ ] Write the browser tests: two days of entries show the one line and no page; three days open the page, also with Gemini off; That's me changes the plan and tomorrow's card, on the other device too; Not me takes it off and is in the next request; Undo brings it back; the quote disappears when its entry is deleted; the question is not there right after a tough entry; an unsafe answer opens help and is saved only as a private entry; a kept answer is in no request; both devices ask once; nothing wider than the screen, in all four looks.
- [ ] Run. Expected: fail. Build it, and add to `CLAUDE.md`: what drives him is his only after "That's me"; a quote is looked up, never copied; Gemini never guesses about his past. Expected: pass. Commit.

## Task 15: Finish

- [ ] Run every check, then the speed tests alone: `npm run e2e -- --workers=1 --grep "at once|300 ms"`. Expected: all pass, under 50 ms and 300 ms.
- [ ] One independent review of Parts 2 and 3, fix, run again.
- [ ] Update the status lines of this plan and the design, and the roadmap. Push, check the preview, report what is unproven.

## Choices this plan adds

1. The weekly review needs one more column than the design listed: `profiles.week`.
2. "Not now", the daily limit and repeated requests are counted per device.
3. If the stronger model is out of free requests, the plan and the week go to the lighter one, instead of falling back at once.
4. The step for now is one of the app's five body steps, not free text. So it is always safe, and the app can count what helps.
5. The build stops after Part 1, because his verdict on the examples can change the instructions.
6. There is one review after Part 1 and one at the end, instead of only one: from Part 1 on, his words can leave the device.
7. "What drives me" takes no new column: `profiles.beliefs` and `profiles.interview` are there and unused.
8. Its counts stand still from Sunday to Sunday, so that there is no reason to look every day.
9. His answers to the weekly question go along with the weekly request, after his Yes and with names hidden, because "May come from" may only use what he wrote.
10. A confirmed thought goes along with every request except the setup. That is what makes the replies fit him.
