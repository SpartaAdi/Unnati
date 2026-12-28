@AGENTS.md

# Unnati

A private app for one person: notice a feeling, handle it well, keep the proof.
Specs: `docs/superpowers/specs/2026-12-22-unnati-rebuild-design.md`, changed by `2026-12-23-unnati-one-box-design.md`, then by `2026-12-23-unnati-reads-my-words-design.md`, `2026-12-23-unnati-four-areas-design.md`, `2026-12-24-unnati-profile-over-time-design.md`, `2026-12-24-unnati-fears-design.md`, `2026-12-25-unnati-activities-design.md`, `2026-12-27-unnati-knows-me-design.md` (all built) and `2026-12-27-unnati-journal-design.md`. Plans: `docs/superpowers/plans/`.

## Must stay true

**Speed**
- One static client shell serves every address. A tab tap changes state and the address, with zero network requests, in under 50 ms.
- `/pulse` paints within 300 ms from the saved copy. No middleware, cookies or server check before first paint.

**Saving**
- Everything is saved on the device first (`src/lib/store/local-store.ts`), then synced (`src/lib/sync/sync.ts`). Screens use `useRecords` and `useStore`, never Supabase directly.
- The newest edit wins. A delete is final on every device and blanks every field. The database enforces both (`unnati_guard`).
- In the six tables that several parts of the app write to (`SHARED` in the store), the newest wins field by field. Such a row is replaced on the server only if it is still the version that was changed here.
- A new table or column goes in a new migration and in `src/lib/records.ts`. A test compares the two.
- One device can still run the older app. A field that is missing in a saved row is unknown, not empty: never fill it in or send it. A new column of his words also needs a trigger, so that a delete from the older app takes it along.

**Days**
- Only `src/lib/day.ts` turns a time into a date, or a date into its last moment (`endOf`). Never slice a UTC string. Use the person's time zone setting, not the device's.

**Counting** (`src/lib/progress.ts`)
- Days, levels and counts are worked out from his entries each time and never saved. There are no points, no EQ score and no streak that can break: don't bring them back.
- Good and tough count the same, and how he felt never counts. Private entries count nowhere. A break never takes anything away.
- A part with nothing to count is left out, not shown as zero.
- How he changes over time (`src/lib/coach/timeline.ts`) is counted each time too: no stored profile, so a deleted entry is gone from it. With one entry a day, the last two days weigh more than the twelve before (`FADE`).
- The four areas (`src/lib/coach/areas.ts`) are his own scores. `days` beside them is one fact for the area of his plan, left out if he skips it.
- What he feared next to what happened (`src/lib/coach/proof.ts`) counts only what he answered, and always all of it, also what went badly.
- A fear before a meeting is a row in `situations` without an entry (`isMeeting`). It is nothing hard that he carries: keep it out of the hours.

**Levels** (`src/lib/coach/abilities.ts`)
- Eight abilities with five levels each. A level says what someone does, never how good he is. He works on two at a time (`focusOf`).
- `abilities` holds only where he said he stands, and since when. `proofs` holds which entry shows which level. The app counts: three days (`NEEDED`), or three weeks for a level that needs weeks (`inWeeks`), move him up.
- A level never goes down by itself. Only he sets it (`Set it myself`), and then counting starts anew.
- The AI only points to a moment (`proofs` in the evening and on Sunday), and only among entries it has just read (`useKeepProofs`). "No, that wasn't it" is final for that entry and ability. A deleted entry is no proof.
- An entry he keeps here or a private one proves nothing. A page from his journal counts on the day it stands on, and nothing before `since` counts.

**Personality** (`src/lib/coach/traits.ts`)
- Twenty statements, five scales, his own view: no type, no comparison with others, no good or bad end. A new round is offered after 30 days, in Growth and in the setup.
- The scales go along with every request. A plan can work on two of them at most (`MOST_GOALS`).

**The one thing for a day** (`src/lib/coach/task.ts`)
- One task, always with a small version, and that counts like the full one. After two days without either, the small one stands there first, and nothing else is said about the break.
- `focus` is his words, `small` and the AI's task are in `coach`. What the app or the AI proposed is saved as his only when he changed it.
- What he said about it is `task_done`: `full`, `small` or `no`. `practice` and `practice_done` are only in cards from before 28 December 2026.

**Sunday** (`src/lib/coach/sunday.ts`, `src/features/sunday/`)
- Open from Sunday 10 am to Tuesday night, once he has been here for some days. One card on Today, no page of its own. Four pages of questions, and he can stop and go on on any device: they are rows in `talk` with `kind` `sunday`.
- What it adds up to is `week` in `profiles`, and "My weeks" in Growth shows it. It goes when an entry it read is deleted (`usable`).
- A good and a hard week look the same: no praise for good days, no colour for tough ones.
- Finishing it on Sunday closes the day. Danger in an answer works as in the talk.
- Scores from the two days before count, so nothing is asked twice.

**Activities** (`src/lib/coach/activities.ts`)
- Ten things of 5 to 20 minutes for how he feels. The AI picks one of them and says how to do it this time, the app does it without the AI. Don't add one for letting anger out: that makes it worse.
- The table `activities` says which one, for which entry, and whether it got lighter. Never a word of his: what he writes for one is an entry with `source` `activity`.
- Such an entry is about a moment that is there already. It opens nothing, is no win, is never followed by another activity, and is never a good thing to remember. Every count of good and tough goes through `moments` (`src/lib/coach/tally.ts`), which leaves it out. Active days and check-ins count it.
- What he writes about an entry he keeps here starts with "Keep this one here" on.
- `todo` from the AI can be missing, in old replies and plans `activity` too. Then the app's own sentence stands there, or nothing.

**Pages from his journal** (`src/lib/coach/journal.ts`)
- A page is an entry with `source` `journal`: `local_date` is the day of the page, `created_at` only when he pasted it. Whatever asks for a time of day goes through `timed`, whatever asks when he was here through `daysHere`. Sort entries by `latestFirst`.
- He says the day himself and nothing is chosen for him. Only such an entry can be moved to another day (`moveTo`).
- One about a day before yesterday (`isOldPage`) opens nothing and gets no reply, also after an edit or a move. The AI still looks at it for danger, with the page alone (`dangerAsk`): what he told would cost as much as for a reply.
- For the AI, a page counts from the day he pasted it, for 14 days (`isLately`). Until an evening has read an old one it is `fresh`: it may add to his profile, but tomorrow is not about it. In the morning only yesterday's page makes the card anew.
- A good page is no win and nothing to remember on the card: its first line can be about anything. No page counts for "the third time today" (`timesToday`), because it can be about the same moments.

**The talk and his profile** (`src/lib/coach/talk.ts`, `facts.ts`)
- One way in, from Today and from Growth (`TalkProvider`): about ten questions, his profile, his 30 days. His text in `app_settings.memory` is the start of the talk. Every question goes by all he told, and none asks what he has answered.
- Two devices make one set: the id of a question comes from its words (`first:What helps you?`), never from its number, or two different questions share a row. That of an evening's line comes from the day and its place (`useFixedId`).
- A question he left out is `skipped`, never an empty `answer`: his other device may have the answer. `talkNow` shows one question for each number, also when two devices made that page apart.
- `seen` on an answer: an AI has read it and saw no danger (`useAskAll`). When it warns, only what it read for the first time becomes a private entry (`suspects`).
- One request of a kind at a time (`oneAtATime`): closing and opening a page never pays twice.
- A line of the profile is a short rewording with the place of his words (`sources`). The app looks each one up: no source, no line. His sentence is looked up again each time (`saidIn`), never copied. A line without `sources` is his own.
- After every edit of a text he told, call `reanchor` (`useTold` does), or the lines lose their quotes.
- A line goes when all its sources are known to be deleted (`TidyProfile`, `isDeleted`). A source that is merely missing is on its way to a new phone.
- `mine`: null is new, true is his, false is a No for good. He alone changes or closes a line that is his. "What drives me" goes along only after "That's me", the other parts also while new.
- An evening adds three lines at most, never to "In short". They are taken off the card's `coach`.
- Danger in the talk: help opens, the words become private entries that know their question (`review.talk`), and the same day he is asked once if it is long over. If so, they are his answer after all (`past`). Then they are read, but no help opens for them again.

**Text boxes**
- Never use `maxLength`, and never set a textarea's value while someone types: dictation gets cut. Show how far over it is instead.
- He writes long: `ROOM_TO_WRITE` (15,000 characters) wherever he tells something, `ROOM_ABOUT_HIM` (40,000) for the one text about himself, 300 for what stands on a card each day. Whatever runs over his words must stay quick at that length (`tests/unit/coach/long.test.ts`).
- A dictation often arrives in one go. Then the page goes to its end, where the buttons are. Never scroll while he types: the browser does that.
- Inputs are 16px or larger, text boxes 17px. Pinch-zoom stays on.

**Screens**
- Three places: Today, Growth, Me. One box for writing, opened by `+` or N. Don't add a fourth place or a second box.
- Growth: levels, profile, 30 days, then "Look closer", one row with its newest line for each of the rest. Something new becomes a row there, not a part of the page. A row with nothing to show is left out.
- "Before I say or send it" is no entry: what he types there is saved nowhere, and is gone from the device when he is done.
- Below 1024px: floating bar and a round `+`. From 1024px: 240px sidebar, no bar, dialogs at most 576px wide, Escape closes.
- The page itself scrolls. No fixed-height screens and no scroll areas inside it.
- Figtree is what the app says, Literata (`font-his`) is headings and what he says himself: entries, wins, quotes, text boxes. Hindi is Mukta in both.
- One thin line (`border-line`) between the parts of a page: `.parts` on Growth, `Setting` on Me. A card has its own edge and no line. The last row of a list has none either, or two lines stand together.
- Colours come from `src/lib/tokens.ts`. Text over the sky uses `ink`. Good and tough differ by position and label, never by colour alone.
- All motion respects Reduce Motion.
- Plain, short English. Features that are locked or not built are never shown, not even greyed out. The one exception is "What comes next" in Me.
- Everything of his on a page sits inside `UnderCover` (`src/components/shell/corner.tsx`), so the eye covers it, also for the keyboard and before the first paint.
- When something works in a new way, change its lines in `src/lib/guide.ts` too.

**Privacy**
- Every table has row-level security, owner only. No secret in the browser or in this public repository, and in tests no sentence from his life: invent one.
- The saved copy for offline use holds only the app's own pages and files, never data or `/api/` replies.
- Live database changes need the owner's yes each time. Touch no other Supabase or Vercel project.

- Names in `localStorage` start with `unnati`, because signing out clears those. His words are never kept there, except text he has not saved yet and the running setup.
- "My copy" in Me holds everything he saved, private entries too. It is made on the device and sent nowhere.

**Reminders**
- A Supabase timer calls the function `remind` every 5 minutes. What is due and what it says is decided in `src/lib/reminders/`, which the app, the function and the tests share.
- On Sunday evening the reminder is about the week, and one that comes after midnight belongs to the evening before.
- He can remove any of the three check-ins: `null` in `Times`, an empty text in `slot_times`. Never close the gap: `reminder_log` goes by the place. The evening always stays, because Today closes the day at that time.
- A lock screen is public: a reminder never holds a feeling, a count or a word of his. It says since when it asks (`sinceQuestion`, the same on Today): the time of his last entry, and after three days no date, because that would read like a reproach. The function reaches the database only through named SQL functions, and none returns his words.
- `push_devices` and `reminder_log` are for the server only, so they are not in `src/lib/records.ts`. No device address or key in logs or replies.
- A reminder waits for a closed browser until the next one is due, at most three hours. Then only the newest one arrives, so a repeat is the same message as the first. Never use `requireInteraction`: on a Mac, Chrome needs a second permission for it, and without that nothing shows.
- `EARLY` (90 minutes) is one number for Today and the reminders. An entry that recent counts as the check-in, also a page about an earlier day.
- Send ordinary push messages, not Declarative Web Push: with that, a tap in Safari loads the page and closes the box he is writing in.
- "On" in Me means that the database accepted this device. Signing out switches it off.

**Who answers** (`src/lib/coach/who.ts`, `credit.ts`, `notices.ts`)
- Claude answers, Gemini steps in: at once while Claude is not connected, and until the next credit once Claude says that this one is used up. After any other failure nobody is asked again: the app uses its own advice.
- `chosen` is what he set, `answering` is who answers today. "Nobody" is a No he gave, nothing saved yet is none. Pick through these, never from the columns.
- He decided that nothing is hidden from either AI: no words taken out, no question before the first request, no note about privacy. Don't bring any of that back.
- Two things stay out all the same: a private entry, and one with "Keep this one here". That box is there while Nobody answers too: what he writes meanwhile is read later.
- Neither AI remembers him. What it should know goes along with every request (`known` in `src/lib/coach/asks.ts`), so a switch loses nothing. "Bring … up to speed" shows him that in six sentences at most: they are only for him to check, never saved and never sent. What he says about himself there is `app_settings.memory`.
- The credit is an estimate: the server adds up what each reply cost (`add_ai_use`), and he can set it right (`setRight`, which also moves the day Claude comes back). Claude's own word that it is used up beats the count.
- One notice at a time on Today. It stays until he closes it, on all his devices. What he closed comes back only when it is news again.
- Which models answer and what they cost stands only in `CLAUDE_MODELS` on the server, never in this repository.
- Nothing is ever bought: no billing account for Gemini and no paid credit for Claude without the owner's yes.

**Understanding his words**
- His words reach an AI only through `askCoach` (`src/lib/coach/ask.ts`) and `/api/coach`.
- `maySend` (`src/lib/coach/material.ts`) decides which entries go along. On a day with a private entry nothing is sent until 4 am.
- Every request syncs first and looks once more right before it sends (`useAi().ask`, `lastLook`), because his Nobody can come from the other device. Never add a wait after that last look.
- An older copy of the app can send requests for days. A new field in a request is optional on the server, or that copy gets no reply and no look at danger. It names no AI and means Gemini, and still hides names as `[Person 1]`.
- The AI gets the ten fixed requests in `src/lib/coach/asks.ts` and nothing else, at most 40 a day. A reply can ask one question back. His answer is `review.back` of that entry, the reply is made once more with it, and there is never a second question. The server checks each one again and stores none of his words.
- Every wait has a "Don't wait" or an end after some seconds, and every place works without an AI. He never sees an error from it, nor a placeholder like `[Person 1]`.
- A question or a piece of advice goes by everything he told, never by one detail of his last answer.
- The advice for a day goes by the 14 days before it, today and yesterday apart from the rest. An old problem that has not come up for a week stays out, also if his plan is about it.
- For the advice, what he writes before 4 am belongs to the evening before (`byEvening`).
- After a skipped evening the morning asks once more (`use-fresh-card.ts`), only while the app is on the screen: it holds the card for 10 seconds at most, and a later answer never changes the card he is reading.
- Don't ask for proofs or a look at the week after each entry: that sends the same words five times a day. The evening and Sunday do it.
- On `daily_cards`, `focus` is his and `coach` is the AI's evening answer. Never write one into the other.
- What the AI says never overwrites what he said himself. An answer that comes after he changed, kept or deleted the entry is dropped.
- What comes up again and again (`src/lib/coach/comes-up.ts`) is counted by the app. The AI only finds words.
- A quote from him is looked up each time (`quoteOf`), never copied. The AI never guesses about his childhood, his parents, a death or a medicine: `readAnswer` drops it unless he wrote that word himself.
- Help opens for unsafe words even when they can't be saved.
- The safety check runs before anything else, in every text box: `LongText` does it unless `ownCheck` is set, which only entries and the talk do. Unsafe words become a private entry (`putAside`) and are saved nowhere else. Private entries are never counted, asked about or coached.
- The word list always misses some, so "Talk to someone" stays in the tough flow and in Me. Add missed phrases to `tests/unit/coach/safety.test.ts` first, with an everyday look-alike.
- An entry holds his words and the reply to them. Never copy his words into another table to show them later. Look them up, so a deleted entry is gone everywhere.
- A setup left halfway (scores, patterns, plan) stays on the device until the plan is made or the day ends.
- The reader learns only from what he corrected (`review.told`), never from its own guesses.
- He says whether it was good or tough. The app only guesses what it was about, and one tap corrects it.
- A feeling can be a word of his own (`src/lib/coach/feelings.ts`), so never treat `emotion` as one of the app's ten. The list is looked up in his entries, never stored.
- `npm run reader` makes `weights.data.ts` from `tools/reader/examples.jsonl`. Never move a line from `exam.jsonl` into the examples.
- Corrections go through `useCoach().change`, which saves them one after the other.

## Checks before any push

```bash
npm run typecheck && npm run lint && npm test && npm run build:e2e && npm run e2e
```

Browser tests use a stand-in for Supabase (`tests/fake-supabase`), so they never touch real data and send no real reminder. They cover iPhone and Mac sizes in light and dark, and fail on any console error.
Three tests measure speed. If they fail in a full run, run them alone: `npm run e2e -- --workers=1 --grep "at once|300 ms"`.
`build:e2e` is only for tests. Deployments use `npm run build`.
