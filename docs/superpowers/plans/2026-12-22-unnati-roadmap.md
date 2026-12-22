# Unnati rebuild: roadmap

Spec: `docs/superpowers/specs/2026-12-22-unnati-rebuild-design.md`

Each plan ends in working, tested software. A plan is written just before it is built, so it uses what the previous one taught us.

| Plan | Spec steps | You can then | Needs from the owner |
|---|---|---|---|
| **1. Foundation** (written) | 2, 3 | Sign in, switch tabs instantly, save "One good thing" offline, see it on the other device | Private repo, go-ahead for the first database change |
| **2. Daily loop** | 4 | Onboarding, Morning Read, Mood Check, Clear it, Evening Check-In, safety path | Paid Gemini key confirmed, go-ahead for `ai_calls` table |
| **3. Reminders** | 5 | Get reminders on iPhone and Mac together | Go-ahead for `push_devices`, `reminder_prefs`, a send log and the scheduler |
| **4. Progress and launch** | 6 | XP, streak, EQ score, Trends, Wins Vault, Tough Moment Prime, Ask Unnati, glossary, page guide, privacy blur, export; live on the real address | Go-ahead for `xp_events` if still needed, archiving old tables, and launch |
| *Seven days of real use* | | | |
| **5. Deep tools** | 7 | Morning Question, Solo Calm, Confidence Transfer, Weekly Calibration, Day-30 | Go-ahead for `weekly_calibrations` |

## Settle in the later plans

- **Plan 2:** crisis numbers checked at build time; how memory is rebuilt after a delete; cap on interview transcript size.
- **Plan 3:** a send log with a unique key per slot and date, so two scheduler runs cannot send twice; `pg_net` calling a protected preview address before launch.
- **Plan 4:** whether XP can be worked out from the entries themselves, which would remove the `xp_events` table; replacing the old installed app's cached files on the iPhone.
