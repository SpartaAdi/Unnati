# Claude and the look: plan for step 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Claude answers first with everything he wrote, Gemini stands behind it, he always sees what it costs, and the app gets its new font and thin lines.

**Architecture:** The device says in a header which AI it wants. The server asks that one, adds up what Claude cost in a new table through the person's own token, and says with its status whether the credit is used up. Who answers, the credit and closed notices are three columns of the one settings row, so both devices agree. All arithmetic (who, credit, notices) is in small pure files that the screens read.

**Tech stack:** as in the repository, plus `@anthropic-ai/sdk` 1.25.0, on the server only.

**Spec:** `docs/superpowers/specs/2026-12-27-unnati-knows-me-design.md`, sections 7, 8, 9, 11 and "Order", step 1.

## Global constraints

- Everything in `CLAUDE.md` that this step does not change: saved on the device first, one box, three places, no scroll areas, no error from an AI shown to him, safety check first.
- Never sent, to either AI: private entries, "Keep this one here", words that sound like danger, anything while Nobody answers, anything until 4 am on a day with a private entry. Everything else goes, with nothing hidden.
- No privacy notice, and the permission question is gone. An earlier No stays a No ("Nobody").
- No model names in code, tests, comments or commits. They stand in the server setting `CLAUDE_MODELS`, the key in `ANTHROPIC_API_KEY`. Without both, Claude is "not connected" and Gemini answers. So the app can go live before the key exists.
- An older copy of the app keeps working for days: no header means Gemini, its placeholders are still accepted, and every new field in a request is optional on the server.
- The database goes live before the app, each with the owner's yes. Nothing here calls a real AI.
- The first paint stays within 300 ms, and a tab tap makes no request.

## Review focus

- Both devices open when the credit runs out: one switch, one notice, and no reply is lost.
- The day the credit renews: 21st at midnight in India, Claude still refuses for some hours. It must not wait another month.
- Renewal day 31 in a short month, and a cycle over New Year.
- His count is far from the billing page: he corrects it, more replies come, the next cycle starts. The correction must not carry over.
- An answer that Claude was paid for but the app can't use: it still counts as used.

## Files

| File | What it is for |
|---|---|
| `supabase/migrations/20261227110201_who_answers.sql` | three columns, longer `memory`, table `ai_use`, function `add_ai_use` |
| `src/lib/coach/who.ts` | who answers now, and every way to change it |
| `src/lib/coach/credit.ts` | cycle, used, pace |
| `src/lib/coach/notices.ts` | the one notice for Today, and closing it |
| `src/lib/server/claude.ts` | the only place that talks to Claude |
| `src/lib/server/count-use.ts` | adds a cost to his table |
| `src/features/coach/who-answers.tsx`, `credit.tsx`, `speed.tsx` | the setting, the counter, "Bring ... up to speed" |
| `src/features/today/notice.tsx` | the card |
| gone | `hide.ts`, `names.ts`, `names.data.ts`, `hidden-names.tsx`, `allow.tsx`, `gemini-section.tsx`, their tests |

### Task 1: Database

- `app_settings`: `ai jsonb`, `credit jsonb`, `closed text[]` (at most 20). `memory` up to 15,000. The rule for a deleted row covers the new columns.
- `ai_use`: the usual columns and rules, `ai text` (`claude` or `gemini`), `micros bigint >= 0` (millionths of a dollar), one row per person, day and AI.
- `add_ai_use(p_day date, p_ai text, p_micros bigint) returns void`, security invoker, for signed-in people only: adds to that row or makes it, and its `updated_at` always moves, so that the other device gets it.
- `records.ts`: `ai: { who?: Ai; instead?: Instead | null }`, `Instead = { who: Ai | "nobody"; until: LocalDate; why: "chosen" | "empty" }`, `credit: { amount: number; day: number; said?: { from: LocalDate; micros: number } }`, `closed: string[]`, table `ai_use`.
- Tests `tests/db/who-answers.test.ts`: two calls add up; another person sees nothing and changes nothing; signed out is refused; a call in the same millisecond still counts; a deleted settings row must be empty.

### Task 2: The arithmetic

- `who.ts`: `type Ai`, `AI_NAME`, `answering(settings, today): Ai | "nobody"`, `chosen(settings): Ai | "nobody"`, `choose(who, settings, at)`, `switchTo(who, until)`, `emptyNow({ settings, uses, today })` and `backNow(settings)`, each giving the fields to save.
  - Nobody means `gemini_since` null after an answer. Choosing an AI sets it again, so that an older copy obeys too.
  - After `until`, Claude answers by itself again.
  - On "empty", `until` is the next credit. In the first three days of a cycle it is tomorrow, because the credit can come some hours late.
- `credit.ts`: `cycleOf(today, day): { from, next }`, `creditNow({ settings, uses, today }): { amount, used, share, from, next, week, lasts: LocalDate | null }` in dollars, `saidUsed(dollars, ...)`. Defaults: 100 dollars, day 21. `said` counts only for its own cycle. `lasts` is null when the credit reaches the next one at this pace.
- `notices.ts`: `noticeNow({ settings, uses, today }): Notice | null` with kinds `empty`, `back`, `near` (90 or 95), `week`, in that order, and `closeNotice(notice, settings)`. A near notice holds the week's lines if those are due too, and closing it closes both.
- Tests: `tests/unit/coach/who.test.ts`, `credit.test.ts`, `notices.test.ts`, with every line of the review focus.

### Task 3: Claude on the server

- `claude.ts`: `claudeSetup(): Setup | null` from the two settings, `askClaude(ask, setup): Promise<{ answer, micros }>`, `class NoCredit`. Official library, one retry, effort `low` for replies and `medium` for the rest, the strong model for plan, evening, week and speed. The shape of an answer gets `additionalProperties: false` on every level.
- An answer that ends in anything but `end_turn`, or that `readAnswer` refuses, is null and still costs.
- `NoCredit`: status 402, `billing_error`, the monthly limit, or 400 with "credit balance is too low".
- `route.ts`: headers `x-unnati-ai` and `x-unnati-day`. 204 not connected, 402 used up, 502 no answer. The cost is saved before the reply goes out, for at most three seconds, and a failure there never costs him the reply. `maxDuration = 120`.
- `signedIn` gives the token instead of true.
- Tests: `tests/unit/claude.test.ts` and `coach-route.test.ts`, with a stand-in for the network and made-up model names.

### Task 4: Nothing hidden

- `ask.ts`: no hiding and no putting back. `askCoach(ask, ai, lastLook: () => boolean)`, patience by AI and kind, `why: "empty"` for 402.
- `asks.ts`: contacts and his own feeling words may be sent. An answer may hold a contact only if he wrote it, links never. "die", "death", "medicine", "diagnosis" only if he used that word himself. Self-harm words never.
- `Known` gets `about?: string` (what he told about himself), `scores?`, `feared?` (meetings: what he feared, whether it came, how it went).
- `material.ts`: `reads: boolean` in place of `since`. `maySend(entry)`.
- `instructions.ts`: the new lines; "honest, and says kindly when a pattern repeats"; health: help to keep to what they or their doctor decided. The line about placeholders only when there are some.
- New kind `speed`: `{ lines, known }`, lines may be empty; answer `{ understood: string[] }`, three to six lines of at most 240 characters.
- The hiding code and its tests go.

### Task 5: Who is asked

- `coach-provider.tsx`: `useAi()` in place of `useGemini()`: `who`, `on`, `paused`, `choose(who)`, `ask`, `tryOut`, `seen` (per AI: connected, last answer).
- Claude not connected: Gemini is asked at once. Credit used up: the switch is saved, then Gemini is asked. Before every request the last look runs again.
- The permission question is gone from the evening, the setup and Me. `meter.ts` keeps what it knows per AI.
- Texts that name Gemini or Google become neutral.
- Tests: `tests/e2e/who.spec.ts`: Claude is asked first; 402 brings Gemini's reply to the same entry and one notice; Nobody sends nothing.

### Task 6: Me and the notices

- "Who answers": Claude, Gemini, Nobody. Bar and "About $31 of $100 used. New credit on 21 January." "My billing page says $", amount and day behind "Set it right". "Bring Gemini up to speed", "Try an example".
- `speed.tsx`: what the AI understood, then "Is something wrong or missing?", kept in `memory`.
- Today: the notice card with a cross, inside the eye, not on a paused day.
- Tests: `tests/e2e/who.spec.ts` in four looks.

### Task 7: The look

- Fonts: Literata for headings and his own sentences, Figtree for the rest, Mukta for Hindi. `font-his` marks his words.
- Growth and Me: a thin line and the same space between sections (`--line` in the tokens). Me from 1024px: name on the left, setting on the right.
- Tests: `tokens.test.ts`, `shell.spec.ts`, and pictures looked at by hand in four looks.

### Task 8: Words and checks

- `guide.ts`, `CLAUDE.md`, the spec's status, "My copy" (what he told about himself).
- All checks, one fresh review, one round of fixes, push to the branch, handoff file. Then ask for the database.
