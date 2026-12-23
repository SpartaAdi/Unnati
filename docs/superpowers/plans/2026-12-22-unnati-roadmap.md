# Unnati rebuild: roadmap

Spec: `docs/superpowers/specs/2026-12-22-unnati-rebuild-design.md`

Each plan ends in working, tested software. A plan is written just before it is built, so it uses what the previous one taught us.

| Plan | Spec steps | You can then | Needs from the owner |
|---|---|---|---|
| **1. Foundation** (built) | 2, 3 | Sign in, switch tabs instantly, save "One good thing" offline, see it on the other device | Private repo, go-ahead for the first database change |
| **2. One box** ([plan](2026-12-23-unnati-one-box.md)) | 4 | Say anything in one box, clear what stays with you, set up tomorrow, see what helps you. Works without Gemini; Gemini adds one evening note | Nothing |
| **3. Reminders** ([plan](2026-12-23-unnati-reminders.md)) | 5 | Get reminders on iPhone and Mac together, change the times | Go-ahead for two tables, two settings columns, eight database functions, a timer and one Supabase function |
| **3b. Gemini reads my words** ([plan](2026-12-23-unnati-reads-my-words.md)) | [its own design](../specs/2026-12-23-unnati-reads-my-words-design.md) | Get a reply to what really happened, a focus and practice from the first day, a 30-day plan from your own words, a weekly review, and a page that shows what drives you | Go-ahead for seven columns and one changed database function, later for the reminder function; your verdict on 30 examples |
| **4. Progress and launch** | 6 | XP, grace days, EQ score, Tough Moment Prime, Ask Unnati, glossary, page guide, privacy blur, export; live on the real address | Go-ahead for `xp_events` if still needed, archiving old tables, and launch |
| *Seven days of real use* | | | |
| **5. Deep tools** | 7 | Morning Question, Solo Calm, Confidence Transfer, Weekly Calibration (mostly covered by 3b), Day-30 | Go-ahead for `weekly_calibrations` |

## Settle in the later plans

- **Plan 4:** the first version's own reminders (one device still registered) must stop at launch.
- **Plan 4:** to a phone, the preview and the live address are two apps. At launch, switch reminders on in the live one and remove the preview's rows from `push_devices` (its `origin` tells them apart), or every reminder comes twice.
- **Later:** an evening time after about 11 pm loses its repeats at midnight.
- **Plan 4:** whether XP can be worked out from the entries themselves, which would remove the `xp_events` table; replacing the old installed app's cached files on the iPhone.
