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

export type Heard = "help" | "paused" | "good" | "win" | "tough";
export interface Saved {
  id: string;
  record: Check;
  what: Heard;
  /** Null when it could not tell. Then `maybe` has the patterns to choose from, the likeliest first. */
  pattern: Pattern | null;
  maybe: Pattern[];
  strong: boolean;
}

/** Corrections are saved one after the other, each on top of the last, however quickly he taps. */
let turn: Promise<unknown> = Promise.resolve();

/** Everything that changes an entry and what hangs on it. The words are always saved before anything is asked. */
export function useCoach() {
  const checks = useRecords("mood_checks");
  const { all, put, remove } = useStore();
  const { timeZone } = useSettings();

  /** His earlier entries and what they were about, so names and meetings start to mean something. */
  const understand = useCallback(
    (note: string, felt: Side | null, except?: string): Reading => {
      const past: Past[] = checks
        .filter((c) => c.side === "tough" && c.note && !c.is_private && c.id !== except)
        .slice(-200)
        .map((c) => ({ note: c.note, pattern: isPattern(c.review?.pattern) ? c.review.pattern : null }));
      return read(note, { felt, past });
    },
    [checks],
  );

  const openFor = (checkId: string) => all("situations").find((s) => s.mood_check_id === checkId && s.status === "open");

  /** A hard one stays open until he does something about it, or says there is nothing to do. */
  async function keepOpen(checkId: string, note: string | null): Promise<RecordOf<"situations">> {
    return (
      openFor(checkId) ??
      put("situations", { mood_check_id: checkId, note, status: "open", is_private: false })
    );
  }

  async function save(note: string, side: Side, entry?: Check, as: As = {}): Promise<Saved> {
    const unsafe = soundsUnsafe(note);
    const paused = coachingPaused(new Date(), timeZone, checks);
    const seen = understand(note, side, entry?.id);
    const fields = {
      side,
      note,
      emotion: unsafe ? null : seen.feeling,
      source: entry?.source ?? ("check" as const),
      ...as,
      is_private: unsafe,
      review: unsafe ? null : { ...BLANK, pattern: seen.pattern, place: seen.place, strength: seen.strength },
    };
    const record = await put("mood_checks", { ...fields, id: entry?.id }).catch((error) => {
      if (!(error instanceof EntryDeleted)) throw error;
      // Deleted on another device while being edited here: the new words are kept as a new entry.
      return put("mood_checks", fields);
    });
    const was = openFor(record.id);
    const done = (what: Heard): Saved => ({
      id: record.id,
      record,
      what,
      pattern: seen.pattern,
      maybe: seen.maybe,
      strong: seen.strength === 3,
    });
    if ((unsafe || side === "good") && was) await remove("situations", was.id);
    if (unsafe) return done("help");
    if (paused) return done("paused");
    if (side === "good") return done(seen.handled ? "win" : "good");
    if (seen.pattern) await keepOpen(record.id, note);
    return done("tough");
  }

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
    const side = next.side ?? entry.side ?? "tough";
    const review = { ...BLANK, ...entry.review, ...(side !== entry.side && { pattern: null }), ...next.review };
    // Tough and about something: suggest the feeling that usually comes with it, until he picks one.
    const usual = side === "tough" && isPattern(review.pattern) ? PLAYBOOK[review.pattern].feeling : null;
    const emotion = next.emotion ?? (side === entry.side && entry.emotion ? entry.emotion : usual);
    await put("mood_checks", { id, side, emotion, review });
    const was = openFor(id);
    if (side === "good" && was) await remove("situations", was.id);
    if (side === "tough" && next.review?.pattern) await keepOpen(id, entry.note);
  }

  function change({ id }: Pick<Check, "id">, next: Change): Promise<void> {
    const mine = turn.catch(() => {}).then(() => apply(id, next));
    turn = mine;
    return mine;
  }

  return { save, tap, change, keepOpen, understand };
}
