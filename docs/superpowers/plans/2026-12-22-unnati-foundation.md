# Unnati Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in app with the Horizon look, four instant tabs, and one real feature ("One good thing") that saves offline and syncs between iPhone and Mac.

**Architecture:** One static client shell serves every address. Entries are written to IndexedDB with an outbox pointer in the same transaction, then synced to Supabase from the browser under row-level security. A service worker makes the shell open without a network. There is no proxy/middleware and no server code in this plan.

**Tech Stack:** Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript 6.0.3 (`eslint-config-next` needs below 6.1), Tailwind 4, `next-themes`, `motion`, `@supabase/supabase-js`, `idb`. Tests: Vitest, `fake-indexeddb`, `@electric-sql/pglite`, `@playwright/test` 1.63.0 (matches the installed browser).

**Spec:** `docs/superpowers/specs/2026-12-22-unnati-rebuild-design.md`

## Global Constraints

- Read the matching page in `node_modules/next/dist/docs/` before using a Next.js API (`AGENTS.md`).
- Tab switch under 50 ms with zero network requests. `/pulse` painted within 300 ms from cache.
- No feature may derive a day from a UTC string. Only `src/lib/day.ts` turns a time into a date.
- Inputs 16px or larger (textareas 17px); pinch-zoom stays enabled; native page scrolling everywhere.
- Below 1024px: bottom dock. 1024px and up: 240px sidebar, no dock, content `max-w-6xl`, dialogs at most 576px, Escape closes.
- Plain English copy. Unbuilt or locked features are never shown, not even as placeholders.
- Good and tough differ by position and label, never by colour alone. Text over the sky uses `ink`; `muted` over the sky fails contrast (3.5:1). `good` and `tough` are for marks, not small text.
- All motion respects Reduce Motion.
- Every table has row-level security, owner only. No secret in the browser or the repository.
- No live database change without the owner's go-ahead. Never touch any other Supabase or Vercel project.
- Commits only on `claude/loving-hypatia-3iqgn3`.

## Decisions made here

| Decision | Why | Alternative rejected |
|---|---|---|
| IndexedDB, not `localStorage`, for entries | Entry and outbox save together or not at all; safe with two tabs open; no 5 MB limit | `localStorage`: simpler, but loses writes across tabs. Still used for drafts, which must save instantly. |
| Session in the browser, no cookies or middleware | Nothing can block a tab tap or first paint | `@supabase/ssr` cookies: needs a server check per page |
| Page loads race the network for 150 ms, then use the cached copy | Fresh when online, instant when not | Pure network-first (the brief) breaks the 300 ms gate on slow mobile data |
| Tests run the real migration in an in-process Postgres | Access rules and sync are proven without touching the live project | A second Supabase project: extra setup |

## Review Focus

1. Dictation longer than 1,500 characters: nothing is cut; the box shows how many characters over, and Save waits. (Task 5)
2. The same entry edited on an offline iPhone and on the Mac, or edited on one and deleted on the other: newest edit wins, a delete is final, both devices end up the same. (Tasks 7, 8, 9)
3. An entry at 00:10 India time, or on a phone set to another time zone: filed under the date in the app's own time zone setting. (Tasks 3, 11)
4. The session expires with entries waiting: nothing is lost, the app stays usable, and signing in sends them. (Tasks 9, 10)
5. iPhone closes the app mid-dictation: the draft is there on return. (Task 5)

## File Structure

```
src/app/layout.tsx              fonts, theme, metadata, viewport
src/app/manifest.ts             home-screen app details
src/app/[[...tab]]/page.tsx     static page for /, /today, /blueprint, /trends, /me, /pulse
src/app/globals.css             Horizon tokens
src/lib/day.ts                  the only date logic
src/lib/ridge.ts                skyline maths
src/lib/records.ts              table names and record types
src/lib/store/local-store.ts    IndexedDB, outbox, merge rules
src/lib/store/drafts.ts         unsaved text
src/lib/sync/sync.ts            push and pull
src/lib/auth/session.ts         Supabase client, sign in and out
src/lib/data-provider.tsx       React access to store, sync state and session
src/components/shell/*          app-shell, sidebar, dock, quick-actions, sync-line
src/components/ui/*             dialog, long-text, button
src/components/skyline.tsx
src/features/today/*            Today screen
src/features/good-thing/*       the form and the list
src/features/me/*               Me screen: theme, time zone, sign out
src/features/sign-in/*
public/sw.js
supabase/migrations/20261222184405_core.sql
tests/unit  tests/db  tests/e2e  tests/fake-supabase
```

---

### Task 1: Clean scaffold

**Files:** Delete: `src/`, `supabase/migrations/*`, `public/sw.js`. Keep: `AGENTS.md`, `docs/`, `public/icons/`, `.env.example`. Create: `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `src/app/layout.tsx`, `src/app/[[...tab]]/page.tsx`, `tests/e2e/smoke.spec.ts`. Add `.impeccable/`, `test-results/`, `playwright-report/` to `.gitignore`.

**Interfaces — Produces:** scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test` (Vitest), `e2e` (Playwright against `next start -p 3100`); Playwright projects `iphone-light`, `iphone-dark` (390x844, touch, mobile) and `mac-light`, `mac-dark` (1440x900).

- [ ] **Step 1:** `git tag v1-antigravity bd65511`, then delete the listed old files. Everything remains in the tag.
- [ ] **Step 2:** Create the configuration with the versions in Tech Stack and `strict: true`. `poweredByHeader: false`. Playwright: `trace: 'off'`, `serviceWorkers: 'block'` by default.
- [ ] **Step 3: Failing test** `smoke.spec.ts`: for each of `/`, `/today`, `/blueprint`, `/trends`, `/me`, `/pulse`, status is 200 and `document.title` is `Unnati`; `/nope` is 404; the test fails on any console error.
- [ ] **Step 4:** Run `npm run build && npm run e2e`. Expected: FAIL (no page).
- [ ] **Step 5:** Implement `page.tsx` with `generateStaticParams` for the six addresses and `dynamicParams = false`.
- [ ] **Step 6:** Run `npm run typecheck && npm run lint && npm run build && npm run e2e`. Expected: PASS, and the build output lists `/[[...tab]]` as prerendered static.
- [ ] **Step 7:** Commit `chore: fresh scaffold`.

### Task 2: Horizon look and theme

**Files:** Create: `src/app/globals.css`, `src/lib/tokens.ts`, `src/components/ui/button.tsx`, `src/app/manifest.ts`. Modify: `src/app/layout.tsx`. Test: `tests/unit/tokens.test.ts`, `tests/e2e/theme.spec.ts`.

**Interfaces — Produces:** `TOKENS: Record<'light'|'dark', Record<TokenName, string>>` with the spec's section 6 values; `TokenName = 'sky'|'far'|'mid'|'ground'|'ink'|'muted'|'action'|'onAction'|'soft'|'good'|'tough'|'sun'`; matching CSS variables and Tailwind colours of the same names (`on-action` in CSS); `<Button variant="primary"|"quiet">`, 28px pill, at least 44px high.

- [ ] **Step 1: Failing tests.** `tokens.test.ts`: contrast is at least 4.5 for `ink/ground`, `muted/ground`, `muted/soft`, `ink/sky`, `onAction/action`, and at least 3 for `good` and `tough` on `ground` and `soft`, in both themes; every token equals the CSS variable of the same name in `globals.css`. `theme.spec.ts`: with the system set to dark, the body background is `rgb(11, 33, 48)` on first paint; in light, `rgb(255, 255, 255)`; the viewport tag has `viewport-fit=cover` and contains neither `maximum-scale` nor `user-scalable`.
- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3:** Implement. Fonts through `next/font/google`: `Anek_Latin` (preloaded) and `Anek_Devanagari` (`preload: false`) in one font stack. Theme through `next-themes`, attribute `data-theme`, default `system`. Manifest: name `Unnati`, `display: standalone`, `start_url: /today`, existing icons.
- [ ] **Step 4:** Run both. Expected: PASS.
- [ ] **Step 5:** Commit `feat: Horizon tokens, type and theme`.

### Task 3: Dates

**Files:** Create: `src/lib/day.ts`. Test: `tests/unit/day.test.ts`.

**Interfaces — Produces:** `type LocalDate = string` (`YYYY-MM-DD`); `localDate(at: Date, timeZone: string): LocalDate`; `localMinutes(at: Date, timeZone: string): number` (0 to 1439); `addDays(date: LocalDate, days: number): LocalDate`; `isTimeZone(value: string): boolean`.

- [ ] **Step 1: Failing tests**

```ts
expect(localDate(new Date('2026-12-22T18:40:00Z'), 'Asia/Kolkata')).toBe('2026-12-23') // 00:10
expect(localDate(new Date('2026-12-22T18:29:59Z'), 'Asia/Kolkata')).toBe('2026-12-22') // 23:59
expect(localMinutes(new Date('2026-12-22T18:40:00Z'), 'Asia/Kolkata')).toBe(10)
expect(localMinutes(new Date('2026-12-22T04:30:00Z'), 'Asia/Kolkata')).toBe(600)
expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
expect(isTimeZone('Asia/Singapore')).toBe(true)
expect(isTimeZone('Mars/One')).toBe(false)
```

- [ ] **Step 2:** Run with `TZ=America/New_York npx vitest run tests/unit/day.test.ts` and again with `TZ=Asia/Kolkata`. Expected: FAIL both.
- [ ] **Step 3:** Implement with `Intl.DateTimeFormat`. Add an ESLint `no-restricted-syntax` rule that rejects `toISOString().slice` and `toISOString().split` everywhere in `src/`.
- [ ] **Step 4:** Run both again. Expected: PASS. Run `npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: one date module`.

### Task 4: Shell and instant tabs

**Files:** Create: `src/components/shell/{app-shell,sidebar,dock,quick-actions}.tsx`, `src/components/ui/dialog.tsx`, `src/features/{today,me}/*-screen.tsx`. Modify: `src/app/[[...tab]]/page.tsx`. Test: `tests/e2e/shell.spec.ts`.

**Interfaces — Produces:** `type Tab = 'today'|'blueprint'|'trends'|'me'`; `<AppShell initialTab: Tab>`; `useTab(): { tab: Tab; go(tab: Tab): void }`; `<Dialog open onClose title>`; `QUICK_ACTIONS: { id: string; label: string; open(): void }[]`, the single list behind the dock's `+` and the sidebar button. `/` and `/pulse` start on `today`; `/pulse` keeps its address for Plan 2.

- [ ] **Step 1: Failing tests** in all four projects:
  - Tapping each tab shows its heading, changes the address, and makes **zero** network requests. Measured in the page from click to the next painted frame, the median of 20 switches is under 50 ms.
  - Browser Back returns to the previous tab. Each tab keeps its own scroll position.
  - iPhone: dock visible, sidebar absent, every tab target at least 44px, last content line can be scrolled clear of the dock. Mac: sidebar 240px wide, dock absent.
  - On every tab `scrollWidth <= clientWidth`, and with 3,000px of injected content the page itself scrolls to the end.
  - Dialog: Escape closes it, focus moves in and returns to the opener, width is at most 576px on Mac.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. All four screens stay mounted, inactive ones `hidden`. Use `window.history.pushState` and listen for `popstate`. Use the native `<dialog>` element with `showModal()`. Blueprint and Trends show one plain sentence: "Your 30-day plan will appear here." and "Your patterns will appear here after a few days."
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: app shell with instant tabs`.

### Task 5: Text box built for dictation

**Files:** Create: `src/components/ui/long-text.tsx`, `src/lib/store/drafts.ts`. Test: `tests/unit/drafts.test.ts`, `tests/e2e/long-text.spec.ts` (uses a test-only page at `/dev-kit`, returned as 404 unless `NEXT_PUBLIC_DEV_KIT=1`).

**Interfaces — Produces:** `<LongText draftKey: string; label: string; hint?: string; max?: number; onSubmit(text: string): Promise<void>; submitLabel: string>` (`max` defaults to 1500); `readDraft(key): string`, `writeDraft(key, text): void`, `clearDraft(key): void`, stored in `localStorage` under `unnati:draft:`.

- [ ] **Step 1: Failing tests**
  - Inserting 1,400 characters in one go (`keyboard.insertText`), and again by paste, keeps every character, including `मैं ठीक हूँ`, line breaks and emoji.
  - Inserting 1,620 characters keeps all 1,620, shows `120 characters over`, and disables the button. Trimming to 1,500 enables it.
  - Typing, then reloading without saving, restores the text. After a successful submit the draft is gone. If `onSubmit` rejects, the text stays and "Couldn't save. Your text is still here." is shown.
  - Focus stays in the box throughout; the DOM node is the same before and after insertion; nothing submits by itself; Enter adds a line.
  - Font size is 17px; empty height is at least 5 lines on iPhone and 7 on Mac; it grows with content with no inner scrollbar.
  - Two quick clicks on the button call `onSubmit` once.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as an **uncontrolled** `<textarea>` with no `maxLength` (it would silently cut dictation). Save the draft on every `input` event and on `pagehide`. Grow with `field-sizing: content`, falling back to setting the height from `scrollHeight`. If `localStorage` throws, keep working without drafts.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: long text box with drafts`.

### Task 6: Skyline

**Files:** Create: `src/lib/ridge.ts`, `src/components/skyline.tsx`. Modify: `src/features/today/today-screen.tsx`. Test: `tests/unit/ridge.test.ts`, `tests/e2e/skyline.spec.ts`.

**Interfaces — Produces:** `type Mark = { minute: number; side: 'good'|'tough' }`; `ridgePoints(marks: Mark[], box: { width: number; height: number; fromMinute: number; toMinute: number }): { x: number; y: number }[]`; `ridgePath(points): string` (closed SVG path); `<Skyline days: Mark[][] size="full"|"strip">`, newest day first, at most three ridges.

- [ ] **Step 1: Failing tests.** For any marks: first `x` is 0, last is `width`, `x` never decreases, every `y` is inside the box, and the path has no `NaN`. A good mark is higher than the resting line and a tough one lower. Zero marks, two marks at the same minute, and a mark before `fromMinute` all work. In the browser: the full skyline is 38 to 42% of the iPhone screen; it becomes a strip of at most 72px while a text box has focus; with Reduce Motion on, nothing animates; it has a text alternative such as "No check-ins yet today".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Resting line at 50% of the height, good at 28%, tough at 66%. Join with a monotone cubic curve so the line never overshoots a mark.
- [ ] **Step 4:** Run. Expected: PASS. Take screenshots of Today in all four projects and compare with the approved Horizon frames.
- [ ] **Step 5:** Commit `feat: skyline`.

**Checkpoint A:** show the owner the four screenshots before continuing.

### Task 7: Database

**Files:** Create: `supabase/migrations/20261222184405_core.sql`, `src/lib/records.ts`, `tests/db/harness.ts`. Test: `tests/db/core.test.ts`.

**Interfaces — Produces:** `type TableName`, `type RecordOf<T extends TableName>`, `TABLES: TableName[]`, `CONTENT_FIELDS: { [T in TableName]: (keyof RecordOf<T>)[] }`; `openTestDb(): Promise<{ as(userId: string): { query(sql, params?) }; close(): Promise<void> }>`, which runs the real migration on PGlite with stand-ins for `auth.uid()`, `authenticated` and `anon`.

Every table has: `id uuid primary key`, `user_id uuid not null default auth.uid() references auth.users on delete cascade`, `local_date date not null`, `created_at`, `updated_at`, `synced_at timestamptz not null`, `deleted_at timestamptz`. All content columns are nullable, so a delete can blank them. An index covers `(user_id, synced_at, id)`.

| Table | Content columns |
|---|---|
| `app_settings` | `time_zone text`, `slot_times text[]`, `unlock_all boolean`, `onboarded_at timestamptz`, `memory text` (up to 600) |
| `profiles` | `version int`, `pillar_scores jsonb`, `interview jsonb`, `strengths jsonb`, `patterns jsonb`, `beliefs jsonb`, `blind_spots jsonb`, `summary text` |
| `sprints` | `number int`, `pillar text`, `result text`, `feeling_shifts jsonb`, `belief_shifts jsonb`, `daily_actions jsonb`, `starts_on date`, `ends_on date`, `status text` (`active`, `archived`) |
| `mood_checks` | `side text` (`good`, `tough`), `emotion text`, `note text`, `source text` (`check`, `evening`), `review jsonb`, `is_private boolean` |
| `situations` | `mood_check_id uuid`, `note text`, `fact text`, `story text`, `ownership text` (`mine`, `partly`, `not_mine`), `choice text` (`say`, `do`, `let_go`), `words text`, `due_on date`, `status text` (`open`, `closed`), `outcome text`, `closed_at timestamptz`, `is_private boolean` |
| `good_things` | `note text` |
| `evenings` | `note text`, `fact_story text`, `conduct text`, `suggested_win text`, `is_private boolean` |
| `daily_cards` | `feel text`, `remember text`, `do_line text`, `watch_emotion text`, `watch_how text`, `focus text`, `done_at timestamptz` |
| `wins` | `note text`, `situation_id uuid`, `source text` (`suggested`, `manual`) |

- [ ] **Step 1: Failing tests**, looping over `TABLES`:
  - User B cannot read, change, or take over (same `id`) user A's row. `anon` can read nothing. Nobody can hard-delete.
  - Inserting with another person's `user_id` stores or exposes nothing under that person.
  - An upsert with an older or equal `updated_at` changes nothing; a newer one wins.
  - After a delete, a **newer** edit changes nothing.
  - A row with `deleted_at` set and any content still present is rejected.
  - `updated_at` a day in the future is stored as at most one minute ahead.
  - `synced_at` sent by the client is ignored and always moves forward.
  - `mood_checks.note`, `situations.note`, `good_things.note` and `evenings.note` reject 1,501 characters. Listed values outside the table above are rejected.
- [ ] **Step 2:** Run `npx vitest run tests/db`. Expected: FAIL.
- [ ] **Step 3:** Write the migration in one transaction. Policies: select, insert and update for `authenticated`, each `user_id = (select auth.uid())`; no delete policy. Explicit `grant select, insert, update … to authenticated` and `revoke all … from anon`. The live database is Postgres 17 and the test one is newer, so use no syntax added after 17. One shared trigger function, on insert and update of every table:

```sql
create function public.unnati_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := least(new.updated_at, pg_catalog.now() + interval '1 minute');
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null or new.updated_at <= old.updated_at then
      return null;               -- keep the stored row
    end if;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.synced_at := pg_catalog.clock_timestamp();
  return new;
end $$;
```

- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: core tables with owner-only access`. **Do not apply it to the live project** (Task 12).

### Task 8: Saving on the device

**Files:** Create: `src/lib/store/local-store.ts`. Test: `tests/unit/local-store.test.ts` (with `fake-indexeddb`).

**Interfaces — Consumes:** `RecordOf`, `CONTENT_FIELDS`, `localDate`. **Produces:**

```ts
openStore(userId: string, now?: () => Date): Promise<LocalStore>
interface LocalStore {
  all<T extends TableName>(t: T): RecordOf<T>[]            // from memory, no deleted rows
  put<T extends TableName>(t: T, r: Partial<RecordOf<T>> & { id?: string }): Promise<RecordOf<T>>
  remove(t: TableName, id: string): Promise<void>
  applyRemote<T extends TableName>(t: T, rows: RecordOf<T>[]): Promise<void>
  outbox(): Promise<{ table: TableName; record: AnyRecord }[]>
  ack<T extends TableName>(t: T, id: string, sentUpdatedAt: string, stored: RecordOf<T>): Promise<void>
  cursor(t: TableName): Promise<string | null>
  setCursor(t: TableName, syncedAt: string): Promise<void>
  subscribe(fn: () => void): () => void
  destroy(): Promise<void>
}
dayId(userId: string, table: 'daily_cards' | 'evenings' | 'app_settings', key: string): string  // UUID v5
```

- [ ] **Step 1: Failing tests**
  - `put` fills `id`, `created_at`, `updated_at` and `local_date` (from `app_settings.time_zone`, default `Asia/Kolkata`). `local_date` does not change on later edits.
  - Record and outbox entry are written together: when the outbox write is forced to fail, neither exists.
  - Three edits offline leave one outbox entry with the latest text.
  - `ack` replaces the local record with the server's `stored` row and clears the outbox entry. If the record was edited after `sentUpdatedAt`, both are left alone, so an edit made during a sync is still sent.
  - `updated_at` always increases, even if the device clock goes backwards.
  - `applyRemote`: newer wins, older is ignored, a remote delete beats a newer local edit and clears its outbox entry.
  - `remove` blanks every field in `CONTENT_FIELDS`, hides the row, and queues it.
  - A second store open on the same user sees the change without a reload (`BroadcastChannel`).
  - `dayId` gives the same id for the same person, table and date, and a different one otherwise.
  - If IndexedDB cannot open, `openStore` rejects with `StorageUnavailable`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with `idb`: database `unnati-<userId>`, stores `records`, `outbox`, `meta`. The outbox holds only table and id, and reads the current record when asked.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: on-device store with outbox`.

### Task 9: Sync

**Files:** Create: `src/lib/sync/sync.ts`, `tests/fake-supabase/server.ts`. Test: `tests/unit/sync.test.ts`.

**Interfaces — Consumes:** `LocalStore`, `openTestDb`. **Produces:** `type SyncState = 'synced'|'waiting'|'offline'|'signed_out'|'error'`; `createSync({ store, client: SupabaseClient, onState(state: SyncState, waiting: number): void }): { now(): Promise<void>; start(): () => void }`; `startFakeSupabase(port = 54329)`, serving sign-in, refresh, sign-out, and table upsert and select over the PGlite database, plus `POST /__test/reset` and `POST /__test/mode` (`ok`, `down`, `expired`, `slow`).

- [ ] **Step 1: Failing tests** with two stores (iPhone, Mac) on one fake server:
  - An entry on one appears on the other after each syncs once.
  - The iPhone's clock is a day ahead: after it saves, a later edit on the Mac still reaches the iPhone.
  - Both edit the same entry offline, then sync in either order, twice: both hold the newer edit.
  - One deletes, the other makes a later edit: both end deleted.
  - Server down: entries stay queued, state is `offline`; when it returns, each row exists exactly once.
  - Reply lost after the server saved: the retry adds nothing and the outbox empties.
  - Session expired: state is `signed_out`, the queue is untouched, and it is sent after sign-in.
  - One rejected row does not block the others; state is `error` and the row stays on the device.
  - 1,200 remote rows all arrive on a new device.
  - Calling `now()` five times at once causes one run, plus one more if something changed meanwhile.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Push per table in batches of 50 with `upsert(rows, { onConflict: 'id', defaultToNull: false })`; if a batch is rejected, send its rows singly. Read the stored rows back with `.select()`; for any row the server kept unchanged, fetch it by `id`. Pass each to `ack`, so the device always takes the server's version of the time. Then pull each table where `synced_at` is after the cursor minus 5 seconds, ordered by `synced_at, id`, 500 at a time. `start()` syncs on start, 500 ms after a write, on `online`, on becoming visible, and every 60 seconds only while something waits. Failures back off from 5 seconds up to 5 minutes.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: sync`.

### Task 10: Signing in and out

**Files:** Create: `src/lib/auth/session.ts`, `src/lib/data-provider.tsx`, `src/features/sign-in/sign-in.tsx`, `src/components/shell/sync-line.tsx`. Modify: `src/components/shell/app-shell.tsx`, `src/features/me/me-screen.tsx`. Test: `tests/e2e/auth.spec.ts`.

**Interfaces — Produces:** `<DataProvider>`; `useRecords<T extends TableName>(t: T): RecordOf<T>[]`; `useStore(): Pick<LocalStore, 'put'|'remove'>`; `useSession(): { status: 'unknown'|'signed_out'|'ready'; needsSignIn: boolean; signIn(email, password): Promise<string | null>; signOut(force?: boolean): Promise<{ waiting: number }> }` (`signIn` returns a plain-English error or null).

- [ ] **Step 1: Failing tests** (Playwright starts the fake server):
  - First visit shows the sign-in form. A wrong password shows "That email or password isn't right." Success shows Today and stays signed in after a reload.
  - There is no way to create an account.
  - Returning visit with the server down: Today appears with saved entries.
  - Expired session: the app stays usable and shows one line, "Sign in to sync". Entries made meanwhile arrive after signing in.
  - Sign out with everything synced removes the device's database, drafts and session. With 2 entries waiting and the server down, it asks "2 entries haven't synced. Sign out and lose them?" and Cancel keeps them.
  - When storage is unavailable, the page says "This browser can't save your entries. Turn off private browsing and try again." and offers no form.
  - Tab switches still make zero requests while signed in.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement with `@supabase/supabase-js` (`persistSession`, `autoRefreshToken`). Remember the last user id in `localStorage` as `unnati:user`, so the store opens before the session check. Call `navigator.storage.persist()` after sign-in. Me shows theme, time zone (validated with `isTimeZone`) and Sign out. The sync line is silent when synced.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: sign in, sign out and sync status`.

### Task 11: One good thing

**Files:** Create: `src/features/good-thing/{good-thing-form,good-thing-list}.tsx`. Modify: `quick-actions.tsx`, `today-screen.tsx`. Test: `tests/e2e/good-thing.spec.ts`.

**Interfaces — Consumes:** `LongText`, `Dialog`, `QUICK_ACTIONS`, `useRecords('good_things')`, `useStore`.

- [ ] **Step 1: Failing tests** in all four projects:
  - `+` (or the sidebar button) → "One good thing" → type → Save: the dialog closes and the line is on Today within 100 ms, with the server set to `slow`.
  - Saved with the server down, reloaded, still there; server back: it appears in a second browser signed in to the same account.
  - Edit and delete work on both browsers. Delete asks once: "Delete this for good?"
  - At 00:10 India time (Playwright clock) with the browser in `America/New_York`, the entry is listed under the new India date.
  - Text shows exactly as written, including `<b>` and Devanagari.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Prompt: "What went well, or what are you grateful for?" At least 1 non-space character, up to 1,500. Today is 65/35 on Mac with the list in the narrow column.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat: one good thing`.

### Task 12: Opens offline, then goes on the preview

**Files:** Create: `public/sw.js`, `src/components/shell/register-sw.tsx`, `CLAUDE.md`. Test: `tests/e2e/offline.spec.ts` (`serviceWorkers: 'allow'`).

**Interfaces — Produces:** service worker caches named `unnati-v2-*`; message `{ type: 'CACHE_ASSETS', buildId: string, urls: string[] }` from the page to the worker.

- [ ] **Step 1: Failing tests**
  - After one online visit, offline `/pulse` and `/today` open fully styled. First paint of `/pulse` from cache is under 300 ms, including when the server takes 5 seconds to answer.
  - When online and quick, a new build is used on the next load.
  - The worker never caches requests to Supabase or `/api/`.
  - On activation it removes caches it does not own (such as `unnati-shell-v6`) and keeps assets for the newest two builds.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Page loads: network and cache race, the cache answers after 150 ms, and the late network reply still updates the cache. `/_next/static/` is cache-first. All six addresses share one cached shell. `skipWaiting` and `clients.claim`.
- [ ] **Step 4:** Write `CLAUDE.md` in under 60 lines: import `@AGENTS.md`, then the Global Constraints above, the date rule, the "never `maxLength`" rule, the merge rules (newest wins, delete is final), and the check commands.
- [ ] **Step 5: Full gate.** `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npm run e2e` in all four projects. Expected: all PASS, zero console errors.
- [ ] **Step 6:** Commit `feat: opens offline`.
- [ ] **Step 7: Checkpoint B, owner's go-ahead required.** Show the migration and the target: Supabase project `zksdksllfapvcsngldql` ("PGA Project"). After a yes: record row counts of the 14 old tables, apply the migration, confirm the counts are unchanged, run the security advisor, and repeat the second-identity check inside a transaction that is rolled back.
- [ ] **Step 8:** Check that public sign-up is off (`/auth/v1/settings` reports `disable_signup: true`). If not, give the owner the dashboard steps.
- [ ] **Step 9:** Push the branch once the repository is private. Confirm the Vercel preview builds and that production still serves the old version.
- [ ] **Step 10: Owner's check on real devices:** add the preview to the iPhone home screen; dictate a good thing with Wispr Flow; see it on the Mac; repeat in airplane mode; switch tabs.

---

## Decisions made while building

Recorded here because the build ledger is not kept in git. Cost if wrong is small unless stated.

**Saving and sync**
- The database accepts a delete whose time is older than the stored edit. Otherwise "a delete is final" fails across devices.
- Saving an edit to an entry deleted elsewhere keeps the words as a new entry.
- When an entry changed on another device, the edit box shows the newer version and offers the unsaved text below it.
- A device clock running fast can win by at most one minute.
- The newest whole row wins, also for settings and daily cards. Plan 2 changes settings to one row each.
- Sync refuses to send entries under another account's session, and signing in as someone else while entries are here is refused.
- One growing retry timer (5 seconds to 5 minutes). A new entry or returning to the app retries at once. A 401 tries one session renewal first.
- Signing out waits at most 3 seconds for the server, then asks.
- Storage reconnects once if iOS drops it. Other storage errors show "Couldn't save" and keep the text.
- Safari may clear storage after long disuse. Synced entries return after signing in; unsynced ones on that device would be lost.
- Ids for once-a-day rows are made asynchronously with the browser's own crypto.
- Free text is capped at 1,500 characters and emotions at 100 in the database, and pillars are limited to the four names.
- No `service_role` access to the new tables until something on the server needs it.

**Screens**
- Quick actions come from one list in the shell. With a single action, `+` opens it directly; with none, `+` is hidden.
- The good things list sits in the main column on Mac until Plan 2 brings the two columns.
- Text boxes grow through a hidden copy of the text, one method for every browser.
- The skyline shrinks while writing through CSS alone, so tapping Save never moves the page.
- Earlier days without check-ins get a fixed gentle ridge without marks.
- New Horizon icons replace the old ones. The theme choice came earlier than planned, with a `/dev-kit` page for tests only.

**Offline**
- One complete saved copy per build, which the service worker finds by itself.
- On a slow connection the previous version may show once after an update. That is the price of opening in 150 ms.

**Tests**
- Each browser-test worker runs its own stand-in server. Tests wait for the app to start before changing the page.

**Left for later:** reopening yesterday's unfinished edit; the short "Sign in to sync" flash after signing in; a host error page replacing the saved page; the Hindi font offline; a misleading message in a build without its Supabase settings.
