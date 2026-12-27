"use client";

import { useCallback } from "react";
import { isPattern, type Pattern, PLAYBOOK, type Side } from "@/lib/coach/playbook";
import { pastOf, read, type Reading } from "@/lib/coach/read";
import type { Answers } from "@/lib/coach/asks";
import { isOldPage, isPage } from "@/lib/coach/journal";
import { BLANK, withoutDanger, withReply } from "@/lib/coach/replies";
import { coachingPaused, soundsUnsafe } from "@/lib/coach/safety";
import { pieces } from "@/lib/coach/talk";
import { answering } from "@/lib/coach/who";
import { ROOM_TO_WRITE } from "@/components/ui/long-text";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { type LocalDate, localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { EntryDeleted } from "@/lib/store/local-store";

type Check = RecordOf<"mood_checks">;
type Review = NonNullable<Check["review"]>;

/** What makes an evening entry different: it belongs to the evening's day, even after midnight. A page, to its own. */
export type As = Partial<Pick<Check, "source" | "local_date">>;

/** kept: an entry he only edited, with nothing new to ask. filed: a page from his journal about a day that is over. */
export type Heard = "help" | "paused" | "good" | "win" | "tough" | "kept" | "filed";
export interface Saved {
  id: string;
  record: Check;
  what: Heard;
  /** Null when it could not tell. Then `maybe` has the patterns to choose from, the likeliest first. */
  pattern: Pattern | null;
  maybe: Pattern[];
  strong: boolean;
}

/** What the AI said was about the old words. */
function wordless(review: Review | null | undefined): Partial<Review> {
  const rest = { ...review };
  delete rest.reply;
  return rest;
}

let turn: Promise<unknown> = Promise.resolve();
/** Changes are saved one after the other, each on top of the last, however quickly he taps. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = turn.catch(() => {}).then(work);
  turn = mine;
  return mine;
}

/** Everything that changes an entry and what hangs on it. The words are always saved before anything is asked. */
export function useCoach() {
  const checks = useRecords("mood_checks");
  const { all, put, remove } = useStore();
  const { timeZone } = useSettings();

  const understand = useCallback(
    (note: string, felt: Side | null, except?: string): Reading => read(note, { felt, past: pastOf(checks, except) }),
    [checks],
  );

  /** What he writes to feel better is about something that is open already, and the day of an old page is over. */
  const opens = (entry: Check) => entry.source !== "activity" && !isOldPage(entry, new Date(), timeZone);

  const about = (checkId: string) => all("situations").filter((s) => s.mood_check_id === checkId);

  /** A hard one stays open until he does something about it, or says there is nothing to do. */
  async function keepOpen(checkId: string, note: string | null): Promise<RecordOf<"situations">> {
    return (
      about(checkId).find((s) => s.status === "open") ??
      put("situations", { mood_check_id: checkId, note, status: "open", is_private: false })
    );
  }

  /** The entry may no longer be shared, or is gone. So is everything that the AI made after reading it. */
  async function forget(id: string): Promise<void> {
    for (const { id: card, coach, practice, practice_done } of all("daily_cards")) {
      if (!coach?.read.includes(id)) continue;
      await put("daily_cards", { id: card, coach: null, ...(practice === coach.practice && !practice_done && { practice: null }) });
    }
    for (const { id: profile, week, beliefs } of all("profiles")) {
      const read = !!week?.read?.includes(id);
      const quoted = beliefs?.some((d) => d.origin?.id === id);
      if (!read && !quoted) continue;
      const moved = week?.moved;
      await put("profiles", {
        id: profile,
        ...(read && { week: { read: [], ...(moved !== undefined && { moved }) } }),
        // What he confirmed or refused is his, and stays without the quote. Of what he took back, only that he did.
        beliefs: (beliefs ?? [])
          .filter((d) => !read || d.mine !== undefined)
          .map((d) => (read && d.mine === null ? { ...d, trigger: null, thought: "", does: null, truer: "", origin: null } : d))
          .map((d) => (d.origin?.id === id ? { ...d, origin: null } : d)),
      });
    }
  }

  /** What follows when an entry turns out to be private: nothing stays open about it, and no advice is left standing. */
  async function hush(id: string): Promise<void> {
    for (const s of about(id)) if (s.status === "open") await remove("situations", s.id);
    for (const a of all("activities")) if (a.mood_check_id === id) await remove("activities", a.id);
    await forget(id);
    const today = localDate(new Date(), timeZone);
    const card = all("daily_cards").find((c) => c.local_date === today);
    // A reminder would otherwise go on asking about it.
    if (card?.practice && !card.practice_done) await put("daily_cards", { id: card.id, practice: null });
  }

  async function store(note: string, side: Side, opened?: Check, as: As = {}, kept = false): Promise<Saved> {
    const entry = opened && (all("mood_checks").find((c) => c.id === opened.id) ?? opened);
    const had = entry?.review;
    // What the AI saw stays true, whatever he edits. He can say himself that it was a false alarm.
    const unsafe = soundsUnsafe(note) || had?.danger === "yes";
    const paused = coachingPaused(new Date(), timeZone, all("mood_checks"));
    const seen = understand(note, side, entry?.id);
    const source = as.source ?? entry?.source ?? "check";
    // Feeling better after writing is good, but it is not yet the old situation handled in a new way. Nor is a good day.
    const calmer = side === "good" && (source === "activity" || source === "journal");
    // Editing the words never undoes what is already there. It only fills in what is missing.
    const pattern = had?.pattern || had?.told ? had.pattern : calmer ? null : seen.pattern;
    const fields = {
      side,
      note,
      emotion: unsafe ? null : (entry?.emotion ?? seen.feeling),
      ...as,
      source,
      is_private: unsafe,
      review: unsafe
        ? had?.danger
          ? { ...BLANK, danger: had.danger }
          : null
        : { ...BLANK, ...(note === entry?.note ? had : wordless(had)), pattern, place: seen.place, strength: seen.strength, ...(kept && { kept }) },
    };
    const record = await put("mood_checks", { ...fields, id: entry?.id }).catch((error) => {
      if (!(error instanceof EntryDeleted)) throw error;
      // Deleted on another device while being edited here: the new words are kept as a new entry.
      return put("mood_checks", { ...fields, ...(source === "journal" && entry && { local_date: entry.local_date }) });
    });
    const { id } = record;
    const done = (what: Heard): Saved => ({ id, record, what, pattern, maybe: seen.maybe, strong: seen.strength === 3 });

    const linked = about(id);
    const won = all("wins").filter((w) => w.situation_id === id);
    if (unsafe) {
      await hush(id);
      return done("help");
    }
    // Copies of the old words follow the new ones.
    for (const s of linked) if (s.note === entry?.note) await put("situations", { id: s.id, note });
    for (const w of won) if (w.note === entry?.note) await put("wins", { id: w.id, note });
    // An old page asks nothing of him, so it needs no rest from it either.
    const old = isPage(record) && !opens(record);
    if (old && !entry) return done("filed");
    if (paused) return done("paused");
    if (old || linked.length || won.length) return done("kept");
    if (side === "good") return done(seen.handled && pattern ? "win" : "good");
    if (opens(record)) await keepOpen(id, note);
    return done("tough");
  }

  const save = (note: string, side: Side, entry?: Check, as?: As, kept?: boolean): Promise<Saved> =>
    inTurn(() => store(note, side, entry, as, kept));

  /** Puts the AI's answer on the entry it is about. False when it came too late. */
  const attach = (
    id: string,
    { note, answer, dangerOnly }: { note: string; answer: Answers["tough"] | Answers["good"]; dangerOnly?: boolean },
  ): Promise<boolean> =>
    inTurn(async () => {
      const entry = all("mood_checks").find((c) => c.id === id);
      const fields = withReply(entry, {
        note,
        answer,
        // He can have moved the page to a day that is over.
        dangerOnly: dangerOnly || (!!entry && isOldPage(entry, new Date(), timeZone)),
        reads: answering(all("app_settings")[0], localDate(new Date(), timeZone)) !== "nobody",
        guess: understand(note, entry?.side ?? null, id).feeling,
      });
      if (!fields) return false;
      await put("mood_checks", { id, ...fields });
      if (fields.is_private) await hush(id);
      return true;
    });

  /** "Keep this one here", on or off, for an entry that is already saved. */
  const keepHere = (id: string, kept: boolean): Promise<void> =>
    inTurn(async () => {
      const entry = all("mood_checks").find((c) => c.id === id);
      if (!entry) return;
      await put("mood_checks", { id, review: { ...BLANK, ...entry.review, kept } });
      if (kept) await forget(id);
    });

  /** A page that stands under the wrong day. */
  const moveTo = (id: string, date: LocalDate): Promise<void> =>
    inTurn(async () => {
      const entry = all("mood_checks").find((c) => c.id === id);
      if (!entry) return;
      const moved = await put("mood_checks", { id, local_date: date });
      // That day is over. What he has begun about it stays.
      const begun = (s: RecordOf<"situations">) => s.choice || s.words || s.feared;
      if (!opens(moved)) for (const s of about(id)) if (s.status === "open" && !begun(s)) await remove("situations", s.id);
    });

  /** "This is not about danger." */
  const falseAlarm = (id: string): Promise<void> =>
    inTurn(async () => {
      const entry = all("mood_checks").find((c) => c.id === id);
      if (!entry) return;
      await put("mood_checks", { id, ...withoutDanger(entry, understand(entry.note ?? "", entry.side, id)) });
      // It was put aside as private. Now it is as open as any other hard one.
      if (entry.side === "tough" && entry.note && opens(entry) && !about(id).length) await keepOpen(id, entry.note);
    });

  /**
   * Words that were no entry yet, and are a private one now: the word list or the AI found them unsafe.
   * `talk`: they are the answer to this question of the first talk, and he can still say that it is long over.
   */
  const putAside = (text: string, review: Pick<Review, "danger" | "talk"> = {}): Promise<void> =>
    inTurn(async () => {
      for (const note of pieces(text, ROOM_TO_WRITE)) {
        const { id } = await put("mood_checks", {
          side: "tough",
          note,
          emotion: null,
          source: "check",
          is_private: true,
          review: { ...BLANK, ...review },
        });
        await hush(id);
      }
    });

  /** Three taps and no words. */
  async function tap(side: Side, feeling: string, as: As = {}): Promise<Check> {
    return put("mood_checks", {
      side,
      emotion: feeling,
      source: "check",
      is_private: false,
      review: BLANK,
      ...as,
    });
  }

  type Change = { side?: Side; emotion?: string; review?: Partial<Review> };

  async function apply(id: string, next: Change) {
    const entry = all("mood_checks").find((c) => c.id === id);
    if (!entry) return; // deleted meanwhile
    const was = { ...BLANK, ...entry.review };
    const side = next.side ?? entry.side ?? "tough";
    const switched = !!entry.side && side !== entry.side;
    const back = switched ? was.other : undefined;
    const review: Review = {
      ...was,
      ...(switched && {
        pattern: back ? back.pattern : side === "tough" && entry.note ? understand(entry.note, side, id).pattern : null,
        told: back?.told ?? false,
        other: { pattern: was.pattern, told: was.told ?? false, emotion: entry.emotion },
      }),
      ...next.review,
      ...(next.review && "pattern" in next.review && { told: true }),
    };
    const usual = side === "tough" && isPattern(review.pattern) ? PLAYBOOK[review.pattern].feeling : null;
    const before = switched ? (back?.emotion ?? null) : entry.emotion;
    // The feeling that only came with the old pattern makes room for the one that comes with the new.
    const came = !switched && isPattern(was.pattern) && before === PLAYBOOK[was.pattern].feeling;
    const emotion = next.emotion ?? (came ? (usual ?? before) : (before ?? usual));
    await put("mood_checks", { id, side, emotion, review });

    const linked = about(id);
    if (side === "good") {
      // Put aside, not closed by him: `closed_at` stays empty, and Tough brings it back.
      for (const s of linked) if (s.status === "open") await put("situations", { id: s.id, status: "closed", closed_at: null });
      return;
    }
    const aside = switched && linked.find((s) => s.status === "closed" && !s.closed_at);
    if (!opens(entry)) return;
    if (aside) await put("situations", { id: aside.id, status: "open" });
    else if (!linked.length && ((switched && entry.note) || next.review?.pattern)) await keepOpen(id, entry.note);
  }

  const change = ({ id }: Pick<Check, "id">, next: Change): Promise<void> => inTurn(() => apply(id, next));

  return { save, tap, change, keepOpen, understand, attach, keepHere, moveTo, falseAlarm, putAside, forget };
}
