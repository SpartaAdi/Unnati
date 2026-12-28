# Unnati rebuild: roadmap

Spec: `docs/superpowers/specs/2026-12-22-unnati-rebuild-design.md`

Each plan ends in working, tested software. A plan is written just before it is built, so it uses what the previous one taught us.

| Plan | Spec steps | You can then | Needs from the owner |
|---|---|---|---|
| **1. Foundation** (built) | 2, 3 | Sign in, switch tabs instantly, save "One good thing" offline, see it on the other device | Private repo, go-ahead for the first database change |
| **2. One box** ([plan](2026-12-23-unnati-one-box.md)) | 4 | Say anything in one box, clear what stays with you, set up tomorrow, see what helps you. Works without Gemini; Gemini adds one evening note | Nothing |
| **3. Reminders** ([plan](2026-12-23-unnati-reminders.md)) | 5 | Get reminders on iPhone and Mac together, change the times | Go-ahead for two tables, two settings columns, eight database functions, a timer and one Supabase function |
| **3b. Gemini reads my words** ([plan](2026-12-23-unnati-reads-my-words.md)) | [its own design](../specs/2026-12-23-unnati-reads-my-words-design.md) | Get a reply to what really happened, a focus and practice from the first day, a 30-day plan from your own words, a weekly review, and a page that shows what drives you | Go-ahead for seven columns and one changed database function, later for the reminder function; your verdict on 30 examples |
| **4. Progress and tools** ([plan](2026-12-23-unnati-progress-and-tools.md)) | 6, 7 | See points, days and an EQ score, take a moment before a meeting, compare day 1 with day 30, look things up, cover a page, take a copy of everything | Nothing. No new table: all of it is worked out from the entries |
| **4b. My four areas** ([plan](2026-12-23-unnati-four-areas.md)) | [its own design](../specs/2026-12-23-unnati-four-areas-design.md) | See Health, Relationships, Career and Money from week to week, with one fact beside the score | Nothing. No database change |
| **4c. Profile over time** | [its own design](../specs/2026-12-24-unnati-profile-over-time-design.md) | Get a morning card made from your last days, see how you change over 14 days and week by week, and get reminders that wait for a closed Mac and come again | Go-ahead to replace the function `remind` once more |
| **4d. What I feared, what happened** ([plan](2026-12-24-unnati-fears.md)) | [its own design](../specs/2026-12-24-unnati-fears-design.md) | Write what could go wrong before you say or do it, say how it went, and see both when you hesitate again | Live since 25 December 2026 (India) |
| **4e. Something to do** ([plan](2026-12-25-unnati-activities.md)) | [its own design](../specs/2026-12-25-unnati-activities-design.md) | Write up to 15,000 characters, and get something practical to do for exactly what is wrong: writing it out, a walk, preparing the talk | Live since 26 December 2026 |
| **4f. Claude and the look** ([plan](2026-12-27-unnati-claude-and-the-look.md)) | [Unnati knows me](../specs/2026-12-27-unnati-knows-me-design.md), step 1 | Get replies from Claude with nothing hidden, Gemini as the backup, see what it costs, read it in the new font | Live since 27 December 2026 |
| **4g. The first talk and my profile** ([plan](2026-12-27-unnati-first-talk-and-profile.md)) | the same, step 2 | See in a reminder since when it asks, answer about ten questions that build on what you told, read and correct what the app knows about you | Live since 27 December 2026: two tables, the app, then the sender `remind` |
| **4h. Pages from my journal** ([plan](2026-12-27-unnati-journal.md)) | [its own design](../specs/2026-12-27-unnati-journal-design.md) | Paste a page from Apple's Journal under the day it is from, and have it counted and read as that day | Live since 27 December 2026: first the migration `20261227180303_journal.sql`, then `main`. The sender `remind` stayed as it is |
| **4i. Sunday, levels and every day** ([plan](2026-12-28-unnati-sunday-levels-every-day.md)) | [Unnati knows me](../specs/2026-12-27-unnati-knows-me-design.md), steps 3 and 4 | See where you stand with each ability and what the next level needs, one thing a day with a small version, look back on the week on Sunday, check a message before you send it | Built. Needs the owner's yes for the migration `20261228090000_levels.sql`, then `main`, then the sender `remind`, in this order |
| **5. Launch** | 6 | Use it on the real address | See below |
| *Seven days of real use* | | | |

Everything up to plan 4c is built, and live since 24 December 2026. Plan 4d is live since 25 December 2026 (India): first its migration `20261224193445_fears.sql`, then `main`. The other way round, the app would have saved to columns that were not there. "Borrow confidence" went with it.

On 15 January 2027, three weeks after 4d went live: if fewer than three fears were answered, take it out again.

Plan 4e went live on 26 December 2026 in the same order as 4d: first its migration `20261226024908_activities.sql`, then `main`. The app fetches every table it knows at each sync, so without the new table nothing would have synced any more.

On 23 January 2027, four weeks after 4e went live: if no activity was done, take them out again.

## Launch

Each step needs the owner's yes. In this order:

1. **Replace the live function `remind`**, so the 10 am reminder names the practice and the 6 pm one asks about it. Done on 23 December 2026, version 2. To go back, deploy the files as they were before commit `82c3d26`. Done again on 24 December for plan 4c, version 3, so a reminder waits until the next one is due instead of 30 minutes. To go back, deploy the files as they were before commit `eca6051`.
2. **Put the new app on the live address.** Done on 24 December 2026, from commit `edaf8d2` on the branch `claude/loving-hypatia-3iqgn3`. To go back, publish commit `bd65511` to production again (about a minute). Vercel's instant rollback no longer reaches it. `main` holds the new app since the same day, and Vercel publishes every push to it. The old addresses open the new places, and the new worker clears the old app's saved files. On the first start the old app may still show once: close it and open it again.
3. **Stop the first version's reminders.** Its address `/api/cron/reminders` went with step 2 and answers 404, so nothing is sent any more. Two rows are left in `push_subscriptions`, and whatever called that address from outside can be switched off.
4. **Switch reminders on in the live app on each device**, then remove the preview's rows from `push_devices` (its `origin` tells them apart). To a phone, the preview and the live address are two apps, so every reminder would come twice.
5. **Archive the first version's tables.** Nothing is deleted.

## Later

- An evening time after about 11 pm loses its repeats at midnight.
