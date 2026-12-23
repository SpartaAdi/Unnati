# Unnati rebuild: design

Status: approved by the owner on 2026-12-22, and changed since by the two designs of 2026-12-23. Built. Date: 2026-12-22.
Section 1 is personal. Do not push this file while the repository is public.

## 1. Why this exists

A private app for one person, on iPhone (home-screen app) and Mac (browser).

The pattern it must change:

1. Something feels unfair, off-plan or out of control, at work or at home.
2. Nothing is said in the moment, but it shows on the face.
3. The thought is carried for hours or days ("why didn't I say that?").

So the core problem is **not** outbursts. It is **keeping it in and carrying it**.
The app succeeds when the same situation leads to a calm sentence said well, or a real letting-go, on the same day.

### Goals
- Notice drift three times a day in under 30 seconds.
- Close every bothering situation: say it, act on it, or let it go.
- Capture one good thing a day.
- Each evening, set up tomorrow: how to start, one focus, one emotion to watch and how to handle it.

### Non-goals
- Other users, sharing, social features, therapy or diagnosis.
- Audio recording or server-side transcription.

### Anti-goals (failure even if everything works)
- It feels like homework, or has more to read than to do.
- It rewards pretending to feel good.
- It turns "take ownership" into self-blame, or talks the user out of a fair conversation.

## 2. Approaches considered

| Approach | Trade-off | Result |
|---|---|---|
| Follow the original brief literally: SOS Reset, Reply Shield, Fact vs Story and Flip it as separate tools | Everything is there, but the user must choose a tool while upset | Rejected |
| **One "Clear it" flow that contains all of them** | One entry point; less visible feature count | **Chosen** |
| Open-ended AI chat | Flexible, but wordy, costly, and feeds rumination | Rejected |

Visual direction: **Horizon** (chosen by the owner over Loom and Plain sentence).

## 3. Daily rhythm (Asia/Kolkata defaults, all editable)

| Time | What | Effort |
|---|---|---|
| Before 10:00 | Nothing. No notifications. Morning Read can be opened if wanted. | 0 |
| 10:00 | Morning Read, then Mood Check (covers since waking) | 1 min |
| 14:00 | Mood Check | 20 sec |
| 18:00 | Mood Check | 20 sec |
| 21:00 | Evening Check-In (also covers the evening mood) | 3 min |
| 22:00 onwards | Nothing | 0 |

Four notifications a day at most. Repeat reminders are off by default; if turned on, 5, 10 or 15 minutes, once or twice. Same times every day, including weekends.

## 4. Features

### 4.1 Available on Day 1

**Mood Check**
- Good or Tough, then one of 10 emotions, plus Other. The four most used come first.
  - Good: Calm, Steady, Grounded, Focused, Clear, Confident, Grateful, Energized, Content, Relieved
  - Tough: Frustrated, Overthinking, Anxious, Insecure, Irritable, Drained, Overwhelmed, Restless, Defensive, Low
- Text box: **required for Tough (15 characters), optional for Good.** One guiding line: "What happened, and how did you handle it?" The five-point guide opens on tap.
- With text: a three-line review (`pattern_or_win`, `management_audit`, `next_step`), 18 words a line at most. Without text: no AI call, a short local message.
- Tough also offers one button: **Clear it**, carrying the text over.

**Clear it** (the core tool; also in the `+` menu)
1. *What happened?* One large box. A message can be pasted here.
2. Optional 60 seconds: hand on heart, slow exhale, soften the face. Skippable.
3. The AI returns, on one screen: the fact, the story, "Is this feeling useful right now?", and whether it is **mine to change**, **partly mine**, or **not mine**.
4. The user picks one:
   - **Say it:** one or two calm sentences to use, and when to say them (now, today, tomorrow). Editable, one-tap copy. For a pasted message, this is the reply.
   - **Do one thing:** one action with a day.
   - **Let it go:** the 60-second reset in five plain lines. It stays open until a later check-in asks "Still on your mind?" and the answer is no.
5. The situation stays **open** until closed. At the next Mood Check or Evening Check-In, one question: "Did you say it?" with Yes, Not yet, or Let it go.
6. Closing it asks "How did it go?" (optional) and may suggest a win.

Without a connection, or if the AI fails twice, the flow continues by hand: the user picks one of the three choices and writes their own words. "Get help with this" appears once the AI is reachable. The AI fields may therefore be empty.

Rules: at most three open situations appear on Today, oldest first. Nothing nags. After seven days the app asks once whether to let it go. The AI must not advise silence when something is unfair and speaking up is reasonable, and must not guess at other people's motives.

**One good thing**
- One line, any time from `+`, and the first question of the Evening Check-In.
- A past one can return in the Morning Read after a tough day.

**Evening Check-In**
1. Good or Tough, and one emotion (this is the fourth mood check of the day).
2. One good thing.
3. Open situations: close or keep.
4. "Anything else from today?" (optional). The day's logs are already summarised, so nothing is repeated.
5. The AI returns: one fact-versus-story line, one honest line on conduct, an optional suggested win (saved only on tap), and tomorrow's card.

**Morning Read** (tomorrow's card, made the evening before)
- Feel, Remember, Do, plus **Watch for**: one emotion and a 30-second way to handle it. One Done button.
- **Today's 1 Focus** comes from the same call and can be edited at any time.
- If the evening was skipped, it is made once on first open and cached for the date.

**Safety**
- If text suggests self-harm or danger, coaching stops and the app shows human help (India: Tele-MANAS and 112; numbers verified at build time). A local phrase check runs before any AI call, and the AI also returns a flag.
- The entry is saved and marked private: never sent to the AI again, not scored, no follow-up question. That day's Evening Check-In skips the AI and keeps the help line visible. Coaching resumes the next day.

### 4.2 After 3 active days
- **Wins Vault** in Blueprint: confirmed wins ("same situation, new behaviour") and manual add. Wins confirmed earlier are already there.
- **Tough Moment Prime:** 30 seconds before a meeting. Soft face, slow exhale, today's focus, one belief. No AI. After this unlock, a matching past win also appears in Clear it.

### 4.3 After 7 active days (built after the first week of real use)
- Morning Deep Question (one a day, cached), Solo Calm Timer (5, 10, 15 min), Confidence Transfer, Weekly Calibration with Sunday pillar scores and "Approve and update my profile".
- Day-30 graduation: pillar scores from onboarding against new ones, and the EQ score of days 1 to 7 against days 24 to 30. Then archive the sprint and start the next pillar. Raw entries are kept from day one, so the baseline is never lost.

Locked features are never shown on Today, Blueprint, Trends or `+`. The roadmap lives in Me, with one quiet line at the bottom of Today. Settings has "Unlock all". An active day is a local date with at least one Mood Check, Clear it or Evening Check-In.

### 4.4 Onboarding (once; the tour can be replayed)
1. Three-card tour.
2. Four pillar sliders (Health, Relationships, Career, Money; 0 to 10) with a line that changes across the bands 0-3, 4-6, 7-8, 9-10.
3. Adaptive interview, 6 to 8 questions covering work **and** home. Answer box directly under the question, 1,500 characters, progress bar at the bottom. The full transcript is sent each turn and each question builds on the last answer. Resumable.
4. Result: profile (strengths, three patterns, root beliefs, blind spots) and the first 30-day plan. The app proposes the pillar (Health first if it scores 6 or lower, otherwise the lowest); the user can change it.

The 30-Day Rewire Plan holds: one result, feeling shifts with a 30-second how-to, belief shifts, daily actions. All editable in Blueprint. Daily actions are not ticked off; the evening call picks one for the next Morning Read's "Do".

### 4.5 Progress (calculated on the device, no AI)
- **XP:** Mood Check 10, good thing 10, Morning Read 15, Solo Calm 15, Evening Check-In 25, Clear it 40, confirmed win 50.
- **Streak:** two grace days a week, reset Monday. Coming back shows "Welcome back".
- **EQ score (0-100), last 14 days,** four equal parts:
  - *Awareness:* check-ins done out of four a day; 70% earns full marks.
  - *Recovery:* median time from opening to closing a situation. Up to 4 h 25, 24 h 18, 48 h 10, longer 4. A situation still open counts by its age, so unfinished ones are not hidden.
  - *Expression:* share of "Say it" and "Do one thing" choices carried through.
  - *Reframing:* confirmed wins; four earn full marks.
  - A part with no data is left out and the rest rescaled. Hidden until five active days.
- Share of good moods is **shown** in Trends but never scored.
- Trends: mood share over 30 days, time-of-day grid (four slots by seven days), average time to let go, one plain sentence of insight.

### 4.6 Everywhere
- Page guide (`i`), Ask Unnati (`?`: local glossary first, AI only if not found), privacy blur, tap-to-define words.
- Export as JSON and Markdown.
- Any entry can be edited or deleted. Deleting removes its text, AI review and linked win from every device and the database, leaving only an empty marker for sync. The AI's rolling memory is cleared and rebuilt from the last 14 days at the next evening call.
- Plain English only: Mood Check, Clear it, Today's 1 Focus, 30-Day Rewire Plan, 60-Sec Reset.

## 5. Text and voice input

The owner dictates with Wispr Flow, which types into the focused field. So the text box is the voice feature:
- Real `<textarea>` elements, at least 5 lines on iPhone and 7 on Mac, growing with content, 1,500 characters, 17px text.
- Fast bulk insertion must work. Never auto-submit, steal focus, or re-render the field while text arrives. Drafts save on the device as you type.
- A microphone button appears only where the browser's live dictation works, and is hidden in the iPhone home-screen app, where it is unreliable.
- English, Hindi (Devanagari) and mixed Hinglish are accepted. Coaching is in plain English. Words meant to be said or sent use the language of the entry or pasted message, in the same script.

## 6. Look: Horizon

- The day is a skyline. Each check-in shapes the ridge: good rises, tough dips. A dip is landscape, not failure. Previous days are the paler ridges behind.
- On Today the skyline is about 40% of the iPhone screen; it shrinks to a thin strip while typing, and on other tabs.
- One signature motion: the ridge redraws when a check-in is saved. All motion respects Reduce Motion.
- Type: Anek Latin and Anek Devanagari, self-hosted.

| Token | Light | Dark |
|---|---|---|
| sky | #8FD0F2 | #1D4B66 |
| far / mid ridge | #5FB2D6 / #2F86AE | #173E56 / #123246 |
| ground | #FFFFFF | #0B2130 |
| ink / muted | #0D2B3A / #4C6875 | #EAF4F8 / #9DB8C4 |
| action / text on it | #0D4F70 / #FFFFFF | #A8DDF5 / #08202D |
| soft surface | #EAF5FB | #14323F |
| good / tough mark | #1B7FB0 / #E4572E | #7CCBEF / #FF8A66 |
| sun | #FFF3C4 | #F6D9C0 |

Good and tough also differ by position and label, never by colour alone.

**iPhone (below 1024px, target 390):** four tabs (Today, Blueprint, Trends, Me) and a centre `+`. Today shows one open card for the time of day; finished ones become slim lines. Safe areas respected. Inputs are 16px or larger; pinch-zoom stays enabled.

**Mac (1024px and up, target 1440):** 240px sidebar with "Log mood check", no bottom dock. Today is 65/35. Dialogs at most 576px wide, closed with Escape. Native page scrolling everywhere.

## 7. Architecture

- **Next.js App Router, TypeScript, Tailwind.** Clean scaffold in this repository; the old version is tagged `v1-antigravity`. Read the bundled Next.js docs before writing code (see `AGENTS.md`).
- **One client shell** holds all four tabs. Switching changes state and the URL only: no network, no auth check. `/pulse` and the four tab URLs open the same static shell.
- **Local first.** Each write goes to the device, then to an outbox that syncs to Supabase. Why: instant saving, works offline, no lost text. Records use client-made UUIDs so retries cannot duplicate; the newest `updated_at` wins. Sign-out clears the device after sync, or warns if something is unsynced.
- **Auth:** Supabase email and password, one existing account, new sign-ups turned off. The shell paints first and checks the session in the background. Every API route verifies the user on the server.
- **Dates:** every record stores its UTC time **and** its local date, from one shared date module. No feature may derive a day from a UTC string.
- **Regions:** the database is in London, so server functions are pinned to London. The screen never waits on them except for AI replies.

### Tables (all with row-level security: owner only)
`app_settings`, `profiles` (versioned), `sprints`, `mood_checks`, `situations`, `good_things`, `evenings`, `daily_cards`, `wins`, `weekly_calibrations`, `xp_events`, `reminder_prefs`, `push_devices`, `ai_calls`.

`situations`: text, fact, story, ownership (`mine`, `partly`, `not_mine`), choice (`say`, `do`, `let_go`), words or action, due date, status (`open`, `closed`), outcome, opened and closed times.

None of these names clash with the old tables, so the live app keeps working during the build. At launch the old tables move, unchanged, to a private `archive_v1` schema. Nothing is deleted.

**Before launch:** the new tables are added to the same Supabase project at step 3, only with the owner's go-ahead. They are additions; the old tables and the live site are untouched. The owner tests on the branch's Vercel preview address. Access rules are tested by simulating a second identity inside a transaction that is rolled back. Test entries are cleared at launch.

### AI
| Calls | Model | Output cap |
|---|---|---|
| Mood review, Clear it, Morning Question, Ask Unnati, interview questions | `gemini-3.5-flash-lite`, minimal thinking | 450 |
| Evening Check-In with tomorrow's card | `gemini-3.5-flash-lite`, minimal thinking | 700 |
| Onboarding profile, Weekly Calibration, Day-30 | `gemini-helium`, low thinking | 3,000 |

- The deep cap is above the brief's 750 because thinking counts towards the cap and truncates replies. Length is controlled by word limits in the prompt instead.
- Context sent: a profile summary under 150 tokens plus a rolling memory of at most 600 characters, which the evening call rewrites. This is how it gets to know the user day by day.
- Every reply is schema-checked and passed through `cleanText()`. A truncated or invalid reply is retried once, then a plain local message is shown. The user's own text is always saved before any AI call.
- One request at a time per action. Model, tokens and fallbacks are logged. A paid-tier key is required, so entries are not used to improve Google's products.

### Reminders
Supabase's scheduler (`pg_cron` with `pg_net`) calls `/api/cron/reminders` every 5 minutes, with the secret in Supabase Vault. It sends to all devices, skips a slot already logged, and removes dead devices on 404 or 410. Title: "Mood Check". One replaceable banner per device. Tapping focuses an open window first.

## 8. Quality gates

- Tab switch under 50 ms with zero network requests. `/pulse` painted within 300 ms from cache.
- Type check, build, unit tests for dates, streaks, scoring and sync.
- Playwright at 390x844 and 1440x900, light and dark: every flow, scrolling, no sideways overflow, inputs 16px or larger, no console errors, no Markdown symbols, bulk text insertion, offline save and sync.
- AI is mocked in tests; a small live check runs once before launch.
- Row-level security tested with a second identity.
- Manual checks by the owner on a real iPhone: install, notification, Wispr dictation.

## 9. Order of work

1. This design (approval), then the detailed plan.
2. Foundation: scaffold, Horizon styles, shell, `CLAUDE.md`.
3. Database, login, local-first sync.
4. Daily loop: onboarding, Morning Read, Mood Check, Clear it, good thing, Evening Check-In.
5. Reminders on iPhone and Mac.
6. Progress and the 3-day unlocks, full test pass, launch, archive old tables. **Seven days of real use.**
7. The 7-day features, adjusted by what the real data shows.

Work happens on a branch. The live site changes only at step 6. Each database change, and the launch, needs the owner's go-ahead.

## 10. Left to the builder

File layout, component names, exact copy within the plain-English rule, SVG ridge maths, test structure.
