"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { type BoxHandle, LongText, ROOM_ABOUT_HIM } from "@/components/ui/long-text";
import { reader, useAi } from "@/features/coach/coach-provider";
import { Moment } from "@/features/write/reply";
import { useCoach } from "@/features/write/use-coach";
import { talkAsk } from "@/lib/coach/material";
import { soundsUnsafe } from "@/lib/coach/safety";
import { ABOUT, fixedQuestions, MOST_QUESTIONS, OPEN_PAGE, talkNow, toldSoFar } from "@/lib/coach/talk";
import { AI_NAME } from "@/lib/coach/who";
import { useFixedId, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import { oneAtATime } from "@/lib/one-at-a-time";
import type { RecordOf } from "@/lib/records";
import { useAskAll } from "./use-told";

type Row = RecordOf<"talk">;
/** Longer than an answer usually takes. After that the app asks its own. */
const TALK_MS = 65_000;

const titleOf = (page: Row[]) => {
  const [from, to] = [page[0].n!, page.at(-1)!.n!];
  const these = to === from ? `Question ${from}` : `Questions ${from} ${to === from + 1 ? "and" : "to"} ${to}`;
  return `${these} of about ${Math.max(ABOUT, to)}`;
};

/** The first talk, page by page. Everything is saved at once, so he can stop anywhere and go on on any device. */
export function TalkDialog({ onClose, onDone }: { onClose(): void; onDone(): void }) {
  const { all, put, isDeleted } = useStore();
  const { timeZone, change } = useSettings();
  const fixedId = useFixedId();
  const ai = useAi();
  const ask = useAskAll();
  const { putAside } = useCoach();
  const help = useHelp();
  const settings = useRecords("app_settings")[0];
  const { open, begun } = talkNow(useRecords("talk"), settings);
  /** The page he has just sent. It stays while its answers are saved one after the other. */
  const [sending, setSending] = useState<Row[] | null>(null);
  const [wait, setWait] = useState<{ until: number; end(): void } | null>(null);
  const boxes = useRef(new Map<string, BoxHandle>());
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const nowOf = () => talkNow(all("talk"), all("app_settings")[0]);

  // Hard words: help is open, and the talk goes on another day.
  const leave = useEffectEvent(onClose);
  const { paused } = ai;
  useEffect(() => {
    if (paused && !sending) leave();
  }, [paused, sending]);

  /** True if at least one of them is new. */
  async function add(questions: string[]): Promise<boolean> {
    const { asked } = nowOf();
    let n = asked;
    for (const question of questions) {
      // The same question is one row on both devices. Two different ones never share a row, so no answer replaces another.
      const id = await fixedId("talk", `first:${question}`);
      if (isDeleted("talk", id) || all("talk").some((t) => t.id === id)) continue;
      await put("talk", { id, kind: "first", n: ++n, question });
    }
    return n > asked;
  }
  async function end() {
    for (const { id } of nowOf().open) await put("talk", { id, skipped: true });
    await change({ onboarded_at: new Date().toISOString() });
  }
  async function finish() {
    await end();
    if (here.current) onDone();
  }

  /** The next page from the AI, or that it knows enough. Null without an answer. It is saved also when he closed this meanwhile. */
  const nextPage = (asked: number, left: number) =>
    oneAtATime("talk", toldSoFar(all("talk"), all("app_settings")[0]?.memory), async (): Promise<"page" | "enough" | null> => {
      const got = await ask((from) => talkAsk(from, localDate(new Date(), timeZone), left));
      if (!got) return null;
      if (got.danger) return got.waits ? "page" : null;
      const now = nowOf();
      // He did not wait, or his other device was quicker.
      if (now.open.length || now.asked > asked) return "page";
      if (!got.answer.questions.length) {
        await end();
        return "enough";
      }
      return (await add(got.answer.questions)) ? "page" : null;
    });

  /** The next page: from the AI, or the app's own questions if it takes too long or can't. */
  async function goOn() {
    const { asked, open: unanswered } = nowOf();
    if (unanswered.length) return;
    // He said "That's enough" on his other device.
    if (all("app_settings")[0]?.onboarded_at) return onDone();
    const left = MOST_QUESTIONS - asked;
    if (left <= 0) return finish();
    if (ai.on && navigator.onLine) {
      const gaveUp = new Promise<null>((done) => setWait({ until: Date.now() + TALK_MS, end: () => done(null) }));
      const next = await Promise.race([nextPage(asked, left).catch(() => null), gaveUp]);
      if (!here.current) return;
      setWait(null);
      if (next === "enough") return onDone();
      if (nowOf().open.length) return;
      // Help is open, or his other device has answered that page already.
      if (next) return onClose();
    }
    const known = all("talk").map((t) => t.question);
    for (;;) {
      const own = fixedQuestions(known);
      if (!own.length) return finish();
      // He can have deleted one of these. It is not asked again.
      if (await add(own.slice(0, left))) return;
      known.push(...own);
    }
  }

  /** While it works, an empty page is on its way to the next one. */
  const busy = useRef(0);
  async function during(work: () => Promise<void>) {
    busy.current++;
    try {
      await work();
    } finally {
      busy.current--;
    }
  }

  // He comes back between two pages, or has told about himself already.
  const arrive = useEffectEvent(() => {
    if (!open.length && (begun || settings?.memory)) void during(goOn);
  });
  useEffect(() => arrive(), []);

  const send = (enough: boolean) =>
    during(async () => {
      setSending(open);
      let [safe, saved] = [true, true];
      for (const { id } of open) {
        const box = boxes.current.get(id);
        const ok = await box?.submit(async (text) => {
          if (!soundsUnsafe(text)) return void (await put("talk", { id, ...(text ? { answer: text } : { skipped: true }) }));
          await putAside(text, { talk: id });
          safe = false;
        });
        if (!ok) saved = false;
      }
      if (!safe) help.show();
      setSending(null);
      if (safe && saved) await (enough ? finish() : goOn());
    });

  const tell = (text: string) =>
    during(async () => {
      if (soundsUnsafe(text)) {
        await putAside(text, { talk: OPEN_PAGE });
        return help.show();
      }
      if (text) await change({ memory: text });
      void during(goOn);
    });

  const page = sending ?? open;
  // He answered this page, or ended the talk, on his other device: nothing is left to do here.
  const empty = !page.length && !wait && (begun || !!settings?.memory);
  const leaveEmpty = useEffectEvent(() => {
    if (!busy.current) onClose();
  });
  useEffect(() => {
    if (empty) leaveEmpty();
  }, [empty]);
  return (
    <Dialog page open onClose={onClose} title={wait ? "One moment" : page.length ? titleOf(page) : "Let me get to know you"}>
      {wait ? (
        <Moment waiting until={wait.until} onGiveUp={wait.end}>
          {`${AI_NAME[whoReads(reader(ai.who, ai.seen))]} is reading all you told it. This can take half a minute.`}
        </Moment>
      ) : page.length ? (
        <>
          <p className="mb-6 text-muted">Leave empty what you don&apos;t want to answer.</p>
          <div className="flex flex-col gap-8">
            {page.map(({ id, question }) => (
              <LongText
                key={id}
                ref={(box) => {
                  if (box) boxes.current.set(id, box);
                  return () => void boxes.current.delete(id);
                }}
                draftKey={`talk:${id}`}
                label={question!}
                ownCheck
              />
            ))}
          </div>
          <Buttons off={!!sending} onNext={() => send(false)} onEnough={() => send(true)} />
        </>
      ) : !begun && !settings?.memory ? (
        <LongText
          draftKey="memory"
          max={ROOM_ABOUT_HIM}
          label="Tell me about yourself"
          hint="Home and work, what is good and what is hard. As long as you like. Then I ask about the rest."
          ownCheck
          buttons={({ submit, tooLong }) => <Buttons off={tooLong} onNext={() => submit(tell)} />}
        />
      ) : null}
    </Dialog>
  );
}

function Buttons({ off, onNext, onEnough }: { off: boolean; onNext(): void; onEnough?(): void }) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <Button disabled={off} onClick={onNext}>
        Next
      </Button>
      {onEnough && (
        <Button variant="quiet" disabled={off} onClick={onEnough}>
          That&apos;s enough
        </Button>
      )}
    </div>
  );
}

const whoReads = (who: ReturnType<typeof reader>) => (who === "nobody" ? "claude" : who);
