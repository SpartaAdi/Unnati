"use client";

import { useReplies } from "@/features/coach/replies";
import { useAskDays } from "@/features/coach/use-ask-days";
import { useCoach } from "@/features/write/use-coach";
import { asFacts, reanchor, type Text } from "@/lib/coach/facts";
import { profileAsk } from "@/lib/coach/material";
import { unread } from "@/lib/coach/talk";
import { useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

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
      await put("talk", { id, answer: text });
      await move({ table: "talk", id }, answer ?? "", text);
    },
    deleteAnswer: (id: string) => remove("talk", id),
    addMore: (text: string) => put("talk", { kind: "more", question: "More about you", answer: text }),
  };
}

/**
 * The AI saw danger in what he has just told. His answers become private entries, help opens, and then he can say
 * that it is long over. True if there is something to ask him about.
 */
export function useDanger(): () => Promise<boolean> {
  const { all, put } = useStore();
  const { putAside } = useCoach();
  const { danger } = useReplies();
  return async () => {
    const texts = unread(all("talk"));
    for (const { id, n, answer } of texts) {
      await putAside(answer!, { danger: "yes", talk: n! });
      await put("talk", { id, answer: null });
    }
    // He has already said that the hard things are long over.
    if (texts.length || !all("talk").some((t) => t.past)) danger();
    return texts.length > 0;
  };
}

/** Asks for new lines and saves those that can be found in his words. Null: no answer. */
export function useNewLines(): () => Promise<{ added: number; lost: number } | null> {
  const { all, put } = useStore();
  const { timeZone } = useSettings();
  const askDays = useAskDays();
  const danger = useDanger();
  return async () => {
    const had = new Set(all("facts").map((f) => f.id));
    const got = await askDays((from) => profileAsk(from, localDate(new Date(), timeZone)));
    if (!got) return null;
    if ("danger" in got.answer) {
      await danger();
      return null;
    }
    // His other device was quicker. One set of lines is enough.
    if (all("facts").some((f) => !had.has(f.id))) return { added: 0, lost: 0 };
    const { ask, read } = got.made;
    const [entries, answers] = [read.slice(0, ask.lines.length), read.slice(ask.lines.length)];
    const [checks, talk, settings] = [all("mood_checks"), all("talk"), all("app_settings")[0]];
    const { lines, lost } = asFacts(
      got.answer.lines,
      {
        about: settings?.memory ? [{ table: "app_settings", id: settings.id, text: settings.memory }] : [],
        told: answers.map((id) => ({ table: "talk", id, text: talk.find((t) => t.id === id)?.answer ?? "" })),
        entry: entries.map((id) => ({ table: "mood_checks", id, text: checks.find((c) => c.id === id)?.note ?? "" })),
      },
      all("facts"),
    );
    for (const line of lines) await put("facts", { ...line, mine: null, until: null });
    return { added: lines.length, lost };
  };
}
