# Reminders: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax. Test first, then code.

**Status:** built, and live on the Supabase project since 2026-12-23. Still open: the owner's own test on iPhone and Mac.

**Goal:** Four calm reminders a day on iPhone and Mac, at times he can change, sent only when they are still needed.

**Architecture:** A Supabase timer calls one Supabase function every 5 minutes. All decisions are pure functions in `src/lib/reminders/`, shared by the app, the function and the tests. The function reaches the database only through named SQL functions that never return his words. The app's worker shows the banner and handles the tap.

**Tech stack:** as before, plus `@block65/webcrypto-web-push` 2.0.0 (exact version, function only) and `http_ece` 1.2.3 (tests only).

**Spec:** `docs/superpowers/specs/2026-12-23-unnati-one-box-design.md` section 7.

> **Changed after the review (2026-12-23):** the message is an ordinary push, not Declarative Web Push, because in Safari a tap on a declarative one loads the page and closes an open box. `save_device` answers whether the address was known, so the app can replace one that Apple or Google dropped. A slot that came more than an hour ago cannot come back that day.

## Global constraints

- `CLAUDE.md` holds. Only `src/lib/day.ts` turns a time into a date. Opening Me makes no network request.
- Times: default 10:00, 14:00, 18:00, 21:00. Allowed 05:00 to 23:45, in order, at least 60 minutes apart.
- A check-in is skipped if he wrote in the 90 minutes before it. A reminder is due for 30 minutes, then dropped.
- Lock screen copy, exactly: "Mood Check" with "How is it going so far?" or "How has it been since 10?"; "Close the day" with "A few minutes, then rest."; "Reminders are on" with "This is how they look."
- No key, email address or device address in the repository, in logs or in a reply.
- Nothing reaches the live database before Task 7, and Task 7 needs the owner's yes.

## Checked before writing this plan

| Fact | How | Sure |
|---|---|---|
| The push package builds a message that an independent decoder reads back, in Node and in Deno 2.9.10 | Ran it | 10/10 |
| A browser test can deliver a push, see one banner after two pushes, and tap it | Ran it, needs `channel: "chromium"` | 10/10 |
| `pg_cron` 1.6.4 and `pg_net` 0.20.4 are available, not installed; Vault is installed; no Supabase functions exist | Read from the live project | 10/10 |
| Free plan allows 500,000 function calls a month; every 5 minutes is about 8,900 | Supabase docs | 9/10 |
| A free project can pause after a week of little use; a warning email comes about a week before | Supabase docs | 9/10 |
| The worker can clear older banners on iPhone | One user report only. If not, up to four banners stack | 6/10, his iPhone settles it |

## Review focus

1. Two timer runs overlap, or one is retried: one banner, never two.
2. He taps a reminder while he is in the middle of writing: his words stay, the box stays.
3. He moves a time, or changes time zone, during the day: a slot that was already sent is not sent again that day.
4. A device is gone (410) and another has a hiccup (503): the first is forgotten, the second stays, nobody gets it twice.
5. Notifications blocked, app not on the Home Screen, or no connection while switching on: Me says what to do and never shows "on" when it isn't.

## Files

| File | Job |
|---|---|
| `supabase/migrations/20261223073529_reminders.sql` | Two tables, two settings columns, eight functions |
| `supabase/migrations/20261223073704_reminders_timer.sql` | Extensions and timer. Not run in tests |
| `src/lib/reminders/slots.ts` | The four times, and the question for each |
| `src/lib/reminders/due.ts` | What is due now, if anything |
| `src/lib/reminders/message.ts` | What the banner says |
| `src/lib/reminders/remind.ts` | The function's request handler |
| `supabase/functions/remind/{index.ts,deno.json}` | Starts the handler with the real database and network |
| `src/lib/reminders/device.ts` | This device: on, off, or why not |
| `src/features/me/reminders.tsx` | The section in Me |
| `public/sw.js` | Shows the banner, handles the tap |

## Task 1: Database

**Files:** create the first migration; modify `src/lib/records.ts`, `tests/db/harness.ts`, `tests/fake-supabase/server.ts`; test `tests/db/reminders.test.ts`.

**Produces**
- `app_settings.repeat_minutes smallint` (5, 10 or 15) and `repeat_count smallint` (1 or 2), both in `CONTENT_FIELDS` and in `app_settings_deleted_is_empty`; `slot_times` null or exactly 4.
- `push_devices(endpoint primary key, user_id, p256dh, auth, origin, label, created_at)`. `endpoint` must match `^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)/`.
- `reminder_log(user_id, local_date, slot 0 to 3, attempt 0 to 2, sent_at)`, primary key the first four.
- Both tables: row-level security on, no policy, no grant to anyone. All access is through these `security definer` functions with an empty `search_path`:

| Function | Who may call it | Does |
|---|---|---|
| `save_device(endpoint, p256dh, auth, origin, label)` | signed in | Adds this device, or takes it over |
| `remove_device(endpoint)` | signed in | Removes his own device |
| `push_public_key() returns text` | signed in | The public key, or null before first use |
| `reminder_facts() returns jsonb` | service role | Per user with a device: `user_id, time_zone, slot_times, repeat_minutes, repeat_count, last_wrote, closed, devices` |
| `reminder_keys(new_public, new_private) returns jsonb` | service role | `{ call, public, private }`; saves the given pair only if there is none |
| `claim_reminder(user_id, local_date, slot, attempt) returns boolean` | service role | True for the first caller only |
| `release_reminder(same four)` | service role | Undoes a claim |
| `forget_device(endpoint)` | service role | Removes a dead device |

- The harness runs every migration except `*_timer.sql`, and stands in for Vault and `service_role`. The fake answers `POST /rest/v1/rpc/<name>` and `GET /auth/v1/user`; the key `service-test` acts as the service role.

- [ ] Write the tests: signed-in and signed-out users can read or write neither table directly; each function refuses the wrong role; `save_device` refuses `https://example.com/x`; Ben cannot remove Anna's device; an entry with the note "zebra" and one marked private leave `reminder_facts()` with exactly the eight keys above and no "zebra"; a deleted entry does not count as written; two `claim_reminder` calls give `[true, false]`, and true again after a release; a second key pair does not replace the first; `slot_times` with 3 values is refused.
- [ ] Run `npx vitest run tests/db`. Expected: the new tests fail, the old ones pass.
- [ ] Write the migration. The call key is made in it: `vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'reminder_call_key')`.
- [ ] Run again. Expected: all pass. Commit.

## Task 2: His own times

**Files:** create `src/lib/reminders/slots.ts`, `src/features/me/reminders.tsx`; modify `src/lib/day.ts`, `src/lib/today-plan.ts`, `src/lib/data-provider.tsx`, `src/features/today/today-screen.tsx`, `src/features/me/me-screen.tsx`; test `tests/unit/slots.test.ts`, `tests/unit/coach/today-plan.test.ts`, `tests/e2e/reminders.spec.ts`.

**Produces**
- `type Times = [number, number, number, number]` (minutes since midnight), `DEFAULT_TIMES`, `slotTimes(saved: string[] | null | undefined): Times`, `timesProblem(times: Times): string | null`, `checkQuestion(times: Times, slot: 0 | 1 | 2): string`.
- `clockLabel(minutes): string` in `day.ts`. `useSettings()` also returns `times` and `repeat`. `todayPlan` takes `times`; `CHECK_TIMES` and `EVENING` go away; `EARLY` becomes 90, so Today and the reminder agree.

- [ ] Write the unit tests:

```ts
expect(slotTimes(null)).toEqual([600, 840, 1080, 1260]);
expect(slotTimes(["09:30", "13:00", "17:00", "22:00"])).toEqual([570, 780, 1020, 1320]);
expect(slotTimes(["18:00", "10:00", "14:00", "21:00"])).toEqual([600, 840, 1080, 1260]); // not usable, so the defaults
expect(timesProblem([600, 640, 1080, 1260])).toBe("Keep them in order, at least an hour apart.");
expect(timesProblem([240, 840, 1080, 1260])).toBe("Choose times between 5 am and 11:45 pm.");
expect([600, 870, 0].map(clockLabel)).toEqual(["10 am", "2:30 pm", "12 am"]);
expect(checkQuestion([600, 870, 1080, 1260], 2)).toBe("How has it been since 2:30?");
```

- [ ] Write the browser tests: a new 2 pm time of 2:30 pm is saved, survives a reload, reaches the other device, and Today then says "Next check-in at 2:30 pm"; two times 30 minutes apart show the message and are not saved; "If I miss one" set to "Again after 10 minutes" and "Twice" is saved; opening Me makes no request; every field is at least 16px.
- [ ] Run both. Expected: fail. Build it: four `<input type="time">` under "Check-ins" and "Evening", one select for repeats and a second one only when repeats are on. Run again. Expected: pass. Commit.

## Task 3: What is due, and what it says

**Files:** create `src/lib/reminders/due.ts`, `src/lib/reminders/message.ts`; test `tests/unit/reminders.test.ts`.

**Consumes:** `Times`, `checkQuestion`.
**Produces**
- `interface Due { date: LocalDate; slot: 0 | 1 | 2 | 3; attempt: 0 | 1 | 2 }`
- `dueReminder(p: { now: Date; timeZone: string; times: Times; repeat: { minutes: number; count: number } | null; lastWrote: Date | null; closed: LocalDate[] }): Due | null`. The latest attempt that has started wins, so an outage never brings two at once.
- `reminderMessage(slot, times, origin): object` and `testMessage(origin): object`, in the Declarative Web Push format: `web_push: 8030` and `notification: { title, body, lang: "en", tag: "unnati", navigate, mutable: true }`. `navigate` is `origin + "/pulse"`, and `origin + "/today"` for the evening and the test.

- [ ] Write the tests as a table, India time, default times:

| Now | Last wrote | Repeat | Closed today | Expected (slot, attempt) |
|---|---|---|---|---|
| 09:59 | never | off | no | none |
| 10:00 and 10:29 | never | off | no | 0, 0 |
| 10:30 | never | off | no | none |
| 10:00 | 08:30 | off | no | none |
| 10:00 | 08:29 | off | no | 0, 0 |
| 10:10 | never | 10 min, 2 | no | 0, 1 |
| 10:10 | 10:05 | 10 min, 2 | no | none |
| 10:20 | never | 10 min, 2 | no | 0, 2 |
| 10:50 | never | 10 min, 2 | no | none |
| 21:00 | 20:50 | off | no | 3, 0 |
| 21:00 | never | off | yes | none |

  Also: 02:00 UTC with Asia/Singapore gives slot 0; no message contains a word from the feeling lists in `src/lib/coach/playbook.ts`.
- [ ] Run `npx vitest run tests/unit/reminders.test.ts`. Expected: fail. Write both files. Expected: pass. Commit.

## Task 4: The sender

**Files:** create `src/lib/reminders/remind.ts`, `supabase/functions/remind/index.ts`, `supabase/functions/remind/deno.json`; test `tests/unit/remind.test.ts`.

**Consumes:** Task 1's functions over HTTP, `dueReminder`, `reminderMessage`, `testMessage`.
**Produces:** `handleRemind(request: Request, env: { url: string; key: string; now(): Date; send: typeof fetch }): Promise<Response>`.
- Header `x-call-key` equal to the saved call key: send what is due. Reply `{ sent: number }`.
- `Authorization: Bearer <his token>` and `{ endpoint }`: send the test to that one device of his. 404 if it isn't his.
- Anything else: 401. `OPTIONS`: 204 with CORS headers.
- Push options: `ttl` 1800, `topic` "unnati", `urgency` "normal". Sender contact: `https://unnati-rouge.vercel.app`.
- 404 or 410 forgets the device. If no device took it and at least one failed otherwise, the claim is released, so the next run tries again. Logs hold a status number and nothing else.

- [ ] Write the tests against the fake database with a pretend push service: wrong key gives 401 and sends nothing; two devices get one message each and `http_ece` reads back the exact JSON; two calls at the same moment send once; a second call 5 minutes later sends nothing; moving 2 pm to 2:20 pm after it was sent sends nothing more; 410 forgets that device and the other still gets it; 503 from all is sent on the next call; 201 and 503 together is not sent again; Ben's token cannot test Anna's device; the key pair is the same on the second call; captured logs contain no device address.
- [ ] Run. Expected: fail. Write the handler and `index.ts`. Expected: pass.
- [ ] Run `index.ts` itself once in Deno 2.9.10 from the scratchpad against the fake. Expected: `{"sent":1}`, then `{"sent":0}`. Commit.

## Task 5: The banner and the tap

**Files:** modify `public/sw.js`, `src/features/write/write-provider.tsx`; test `tests/e2e/banner.spec.ts` (`channel: "chromium"`, one iPhone size and one Mac size).

**Produces:** the worker posts `{ open: "/pulse" | "/today" }` to an open window and focuses it, or opens one. Opening the app clears banners that are still showing.

- [ ] Write the tests: two pushes leave one banner, with the newest text; a tap with the app open on Growth opens the box without a page load; a tap on the evening banner shows Today; a tap while a half-written entry is open keeps the box and the words; a tap with no window opens `/pulse`; a push that isn't ours or isn't JSON shows "Unnati" and throws nothing; opening the app clears the banner; offline tests still pass.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 6: Switching it on

**Files:** create `src/lib/reminders/device.ts`; modify `src/features/me/reminders.tsx`, `src/lib/data-provider.tsx`; test `tests/e2e/reminders.spec.ts`.

**Produces**
- `type DeviceState = "on" | "off" | "blocked" | "needs_home_screen" | "unsupported"`; `deviceState(): Promise<DeviceState>`, answered on the device alone; `turnOn(): Promise<DeviceState | "offline">`; `turnOff(): Promise<void>`; `keepDevice(): Promise<void>`, run after the first sync, which saves the device again if the phone changed its address.
- "On" is stored only after the database accepted the device. Permission is asked first, inside the tap, because iPhone requires it.
- Signing out turns this device off. If that can't reach the server, the phone's own subscription is still cancelled, and the sender forgets it on its first 410.

Copy:

| State | Text |
|---|---|
| off | Button "Remind me on this device" |
| on | "On for this device." Buttons "Send one now" and "Turn off" |
| needs_home_screen | "On iPhone, first add Unnati to your Home Screen: tap Share, then Add to Home Screen. Open it from there and come back here." |
| blocked | "Notifications are blocked. Allow Unnati in your device's notification settings." |
| unsupported | "This browser can't show reminders." |
| offline | "No connection. Try again when you're online." |

- [ ] Write the tests with a pretend subscription in the browser: each state shows its text; switching on saves the device, sends the test once and still shows "On" after a reload; no connection leaves it off; turning off and signing out both remove the device; a changed address is saved on the next opening.
- [ ] Run. Expected: fail. Build it. Expected: pass. Commit.

## Task 7: Review, then live

- [ ] Update `CLAUDE.md`: his words never leave through reminders; server-only tables live outside `records.ts`; the 90 minutes are one number, shared by Today and the reminders.
- [ ] Run all checks in `CLAUDE.md`. One independent review of the branch, one fix pass, push.
- [ ] **With the owner's yes only**, on Supabase project `zksdksllfapvcsngldql` and nothing else: apply the first migration; deploy the function `remind` with `verify_jwt` off, because it does its own check; apply the timer migration: `unnati-reminders` every 5 minutes, `unnati-reminders-tidy` weekly, which removes log rows older than 30 days and timer history older than 7. Rename both files to their live versions.
- [ ] Check: `net._http_response` shows 200 within 5 minutes and `push_public_key()` is no longer null; the security advisor shows nothing new above "info"; row counts in the first version's tables are unchanged.
- [ ] The owner, on the preview, on iPhone and on Mac: switch on, see the test banner, tap it. Then wait for the next slot. Look for: one banner per device, one banner after two reminders, and none after writing.

**To undo:** `select cron.unschedule('unnati-reminders');` stops everything at once. Nothing else in the app depends on it.
