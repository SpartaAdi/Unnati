"use client";

import { useReplies } from "@/features/coach/replies";
import { useAskDays } from "@/features/coach/use-ask-days";
import { useCoach } from "@/features/write/use-coach";
import { reanchor, type Text } from "@/lib/coach/facts";
import type { Answers, Danger } from "@/lib/coach/asks";
import { type Made, type Material, profileAsk } from "@/lib/coach/material";
import { suspects, toldSoFar } from "@/lib/coach/talk";
import { useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { oneAtATime } from "@/lib/one-at-a-time";
import type { RecordOf } from "@/lib/records";
import { isFromHere, useKeepLines } from "./use-keep-lines";

/** What he told outside of his entries. After a change, the lines of his profile still know where his words stand. */
export function useTold() {
  const { all, put, remove } = useStore();
  const { change } = useSettings();
  const move = async (where: Pick<Text, "table" | "id">, before: string, after: string) => {
    for (const fields of reanchor(all("facts"), where, before, after)) await put("facts", fields);
  };
  return {
    async saveAbout(text: string) {
      const row = all("app_settings")[0];
      await change({ memory: text || null });
      if (row?.memory) await move({ table: "app_settings", id: row.id }, row.memory, text);
    },
    async saveAnswer({ id, answer }: RecordOf<"talk">, text: string) {
      // The words are new, so no AI has read them yet.
      await put("talk", { id, answer: text, seen: null });
      await move({ table: "talk", id }, answer ?? "", text);
    },
    deleteAnswer: (id: string) => remove("talk", id),
    addMore: (text: string) => put("talk", { kind: "more", question: "More about you", answer: text }),
  };
}

/** The text about himself after which help was opened. It can't become a private entry, so help would open each time. */
let shownFor: string | null = null;

/**
 * The AI saw danger in what `went` along. The answers it read for the first time become private entries, help opens,
 * and then he can say that it is long over. True if there is something to ask him about.
 */
function useDanger(): (went: string[]) => Promise<boolean> {
  const { all, put } = useStore();
  const { putAside } = useCoach();
  const { danger } = useReplies();
  return async (went) => {
    const answers = suspects(all("talk"), went);
    for (const { id, answer } of answers) {
      await putAside(answer!, { danger: "yes", talk: id });
      await put("talk", { id, answer: null });
    }
    const about = all("app_settings")[0]?.memory ?? "";
    // He has already said that the hard things are long over, or has seen the help page for the same text.
    const known = !answers.length && (all("talk").some((t) => t.past) || shownFor === about);
    if (!answers.length) shownFor = about;
    if (!known) danger();
    return answers.length > 0;
  };
}

/**
 * Asks about all he told. What an AI has read without a word about danger is marked, so that a later warning is
 * about something newer. Danger is dealt with here, once for each request.
 */
export function useAskAll() {
  const { all, put } = useStore();
  const askDays = useAskDays();
  const danger = useDanger();
  return async <K extends "talk" | "profile" | "month" | "sunday" | "review">(make: (from: Material) => Made<K> | null) => {
    const got = await askDays(make);
    if (!got) return null;
    if ("danger" in got.answer) return { danger: true as const, waits: await danger(got.made.read) };
    for (const { id, seen, answer } of all("talk")) if (answer && !seen && got.made.read.includes(id)) await put("talk", { id, seen: true });
    return { danger: false as const, answer: got.answer as Exclude<Answers[K], Danger>, made: got.made };
  };
}

/** Asks for new lines and saves those that can be found in his words. Null: no answer. */
export function useNewLines(): () => Promise<{ added: number; lost: number } | null> {
  const { all } = useStore();
  const { timeZone } = useSettings();
  const ask = useAskAll();
  const keep = useKeepLines();
  return () =>
    oneAtATime("profile", toldSoFar(all("talk"), all("app_settings")[0]?.memory), async () => {
      let had: Set<string> | null = null;
      const got = await ask((from) => {
        // The first look is right after the sync.
        had ??= new Set(from.facts.map((f) => f.id));
        return profileAsk(from, localDate(new Date(), timeZone));
      });
      if (!got || got.danger) return null;
      // His other device was quicker. One set of lines is enough.
      const theirs = all("facts").filter((f) => f.sources?.length && !had!.has(f.id) && !isFromHere(f.id)).length;
      if (theirs) return { added: theirs, lost: 0 };
      return keep(got.answer.lines, { lines: got.made.ask.lines.length, read: got.made.read });
    });
}
