"use client";

import { useCallback } from "react";
import { type Feeling, isPattern, type Pattern, PLAYBOOK, type Side } from "@/lib/coach/playbook";
import { type Past, read, type Reading } from "@/lib/coach/read";
import { coachingPaused, soundsUnsafe } from "@/lib/coach/safety";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import type { RecordOf } from "@/lib/records";
import { EntryDeleted } from "@/lib/store/local-store";

type Check = RecordOf<"mood_checks">;
export type Review = NonNullable<Check["review"]>;
const BLANK: Review = { pattern: null, place: null, strength: 1, step: null, lighter: null };

/** What makes an evening entry different: it belongs to the evening's day, even after midnight. */
export type As = Partial<Pick<Check, "source" | "local_date">>;

/** kept: an entry he only edited, with nothing new to ask. */
export type Heard = "help" | "paused" | "good" | "win" | "tough" | "kept";
export interface Saved {
  id: string;
  record: Check;
  what: Heard;
  /** Null when it could not tell. Then `maybe` has the patterns to choose from, the likeliest first. */
  pattern: Pattern | null;
  maybe: Pattern[];
  strong: boolean;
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

  /** With what he said earlier entries were about, so names and meetings start to mean something. */
  const understand = useCallback(
    (note: string, felt: Side | null, except?: string): Reading => {
      const past = checks
        .filter((c) => c.side === "tough" && c.note && !c.is_private && c.id !== except && c.review?.told)
        .flatMap(({ note, review }): Past[] => (isPattern(review?.pattern) ? [{ note, pattern: review.pattern }] : []));
      return read(note, { felt, past: past.slice(-200) });
    },
    [checks],
  );

  const about = (checkId: string) => all("situations").filter((s) => s.mood_check_id === checkId);

  /** A hard one stays open until he does something about it, or says there is nothing to do. */
  async function keepOpen(checkId: string, note: string | null): Promise<RecordOf<"situations">> {
    return (
      about(checkId).find((s) => s.status === "open") ??
      put("situations", { mood_check_id: checkId, note, status: "open", is_private: false })
    );
  }

  async function store(note: string, side: Side, opened?: Check, as: As = {}): Promise<Saved> {
    const entry = opened && (all("mood_checks").find((c) => c.id === opened.id) ?? opened);
    const unsafe = soundsUnsafe(note);
    const paused = coachingPaused(new Date(), timeZone, all("mood_checks"));
    const seen = understand(note, side, entry?.id);
    // Editing the words never undoes what is already there. It only fills in what is missing.
    const had = entry?.review;
    const pattern = had?.pattern || had?.told ? had.pattern : seen.pattern;
    const fields = {
      side,
      note,
      emotion: unsafe ? null : (entry?.emotion ?? seen.feeling),
      source: entry?.source ?? ("check" as const),
      ...as,
      is_private: unsafe,
      review: unsafe ? null : { ...BLANK, ...had, pattern, place: seen.place, strength: seen.strength },
    };
    const record = await put("mood_checks", { ...fields, id: entry?.id }).catch((error) => {
      if (!(error instanceof EntryDeleted)) throw error;
      // Deleted on another device while being edited here: the new words are kept as a new entry.
      return put("mood_checks", fields);
    });
    const { id } = record;
    const done = (what: Heard): Saved => ({ id, record, what, pattern, maybe: seen.maybe, strong: seen.strength === 3 });

    const linked = about(id);
    const kept = all("wins").filter((w) => w.situation_id === id);
    if (unsafe) {
      for (const s of linked) if (s.status === "open") await remove("situations", s.id);
      return done("help");
    }
    // Copies of the old words follow the new ones.
    for (const s of linked) if (s.note === entry?.note) await put("situations", { id: s.id, note });
    for (const w of kept) if (w.note === entry?.note) await put("wins", { id: w.id, note });
    if (paused) return done("paused");
    if (linked.length || kept.length) return done("kept");
    if (side === "good") return done(seen.handled && pattern ? "win" : "good");
    await keepOpen(id, note);
    return done("tough");
  }

  const save = (note: string, side: Side, entry?: Check, as?: As): Promise<Saved> =>
    inTurn(() => store(note, side, entry, as));

  /** Three taps and no words. */
  async function tap(side: Side, feeling: Feeling, as: As = {}): Promise<Check> {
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
    if (aside) await put("situations", { id: aside.id, status: "open" });
    else if (!linked.length && ((switched && entry.note) || next.review?.pattern)) await keepOpen(id, entry.note);
  }

  const change = ({ id }: Pick<Check, "id">, next: Change): Promise<void> => inTurn(() => apply(id, next));

  return { save, tap, change, keepOpen, understand };
}
