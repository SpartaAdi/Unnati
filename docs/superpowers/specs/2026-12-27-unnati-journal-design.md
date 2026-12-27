# Unnati: a page from my journal

27 December 2026. Adds to `2026-12-27-unnati-knows-me-design.md`. Approved 27 December 2026.

## Why

He also writes in Apple's Journal, on his Mac and iPhone, and asked for a place to paste a page when he wants to: "That might also add more context to how I'm feeling and everything."

Today he has two ways, and neither fits. The + box files a page under the moment he pastes it, so Tuesday's page counts as Friday's. "Tell me more" in My profile has no day at all, and goes along with every request for good.

**A page belongs to the day he wrote it.** What it says about that day counts there. What it says about him for good becomes a line of his profile, with the page as its source.

## What he sees

**The way in** is one line in the + box, under "Keep this one here": "Paste from my journal". No new place and no second box: it is the same box with one question more.

**The page, "From my journal":**
1. "Which day is it from?" Today, Yesterday, Another day (the date field of the phone or Mac; any day in the past). Nothing is chosen beforehand, because a wrong day would never be noticed.
2. "Paste the page here." The same box as everywhere, 15,000 characters, and typing works too.
3. "On the whole, was it good or tough?" Good or Tough saves it. Without a day or without words neither can be tapped.
4. "Keep this one here", as for every entry.

**After saving:**

| The page is from | What happens |
|---|---|
| Today or yesterday | The same as for any entry: Claude answers, with ways out if it was tough |
| Longer ago | "Saved to Friday 18 December. Claude reads it for your next card." with "Another page" and "Done". No reply and nothing stays open, because the moment is over, and several pages in a row go quickly |

The sentence names whoever answers, Claude or Gemini, and is left out while Nobody does or the page is kept here.

**Where he finds it:** under its day, in "Today so far" or Past days. "From my journal" stands where other entries show their time. A tap opens it, like every entry. There he can also move it to another day. Then nothing opens by itself, and what was still open about it goes if he had not begun it.

**The same page twice:** "This page is here already." with its day and "Open it", and nothing is saved again.

## How it counts

- It is one entry on its day: good or tough, what it was about, "How I'm changing", active days.
- It has no time of day. So it stays out of "When it gets hard", out of the advice on reminder times and off the sky on Today, and no part of the day goes along to the AI.
- A page is about a whole day. So a good one is never a win by itself, nor something to remember on the morning card: the app would quote its first lines, whatever they are about.
- A page about something he already wrote with + counts as one more. That is accepted: it touches all counts alike, and a question about it each time would cost more than it gives.

## What the AI reads

- A page goes along like an entry, marked as a journal page, with how many days ago it was.
- **However old it is, it is read:** it goes along for two weeks from the day he pastes it, not from the day it is about. Without that, a page from last month would never be read.
- It can change the next morning card and add to the three profile lines of an evening. Pasted in the morning before "Done", yesterday's page makes that morning's card anew. After "Done" the card stays.
- The words are looked at for danger first, as everywhere. Unsafe words open help and become a private entry. The word list always misses some, so the AI looks at an older page once as well, only for that: he sees nothing else of it.

## What is saved

- `mood_checks.source` gets one more value, `journal`. One small change in the live database, before the app, with his yes.
- `local_date` is the day of the page, `created_at` the moment he pasted it. Anything that takes the time of day from `created_at` leaves these entries out.
- The server takes "3 days ago" only up to 30 days and only with a part of the day. It must also take older ones, and ones without a part.

## Not now

- **The file that Journal exports.** It holds everything he ever wrote, each time, so he would tick what comes in. Worth it once he has pasted about ten pages by hand. It needs one real export to see what is in it.
- Photos, voice notes and places from Journal. Only the text comes along.
- Reading Journal by itself. A web app can't.

## Ways considered

1. **An entry with a day of its own.** Chosen. Counts, morning card and profile work with it as they are.
2. **Bring in the exported file.** Less work for many pages. More for one page, because the export is always everything.
3. **Into "Tell me more".** Nothing to build. But no day and no feeling, it counts nowhere, and all of it goes along with every request for good.

## How we know it works

- Tests: the day is kept on both devices, an old page is read once more after pasting, no hard time and no mark on the sky, nothing open for an older page, the same page twice, dangerous words, all four looks.
- After two weeks: how many pages he pasted, next to how many entries he wrote with +. If pages come and entries don't, the journal is his real habit, and the app should be built around that.
