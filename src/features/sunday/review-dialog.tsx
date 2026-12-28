"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Bar } from "@/components/ui/bar";
import { Dialog } from "@/components/ui/dialog";
import { reader, useAi } from "@/features/coach/coach-provider";
import { useScoring } from "@/features/growth/areas";
import { Questions, useQuestions } from "@/features/talk/questions";
import { Buttons } from "@/features/talk/talk-dialog";
import { useAskAll } from "@/features/talk/use-told";
import { TaskSaid } from "@/features/today/task-said";
import { useTask } from "@/features/today/use-task";
import { Moment } from "@/features/write/reply";
import { focusOf } from "@/lib/coach/abilities";
import { scoringDue } from "@/lib/coach/areas";
import { saidIn } from "@/lib/coach/facts";
import { pageDay } from "@/lib/coach/journal";
import { sundayAsk } from "@/lib/coach/material";
import { originOf } from "@/lib/coach/origin";
import { CHANGE, isMonthly, NUMBERS, ownQuestions, PAGES, type Question, type SundayPage, sundayNow } from "@/lib/coach/sunday";
import { toldSoFar } from "@/lib/coach/talk";
import { weekOf } from "@/lib/coach/week";
import { AI_NAME } from "@/lib/coach/who";
import { useFixedId, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, eveningDate, type LocalDate, localDate, localMinutes } from "@/lib/day";
import { oneAtATime } from "@/lib/one-at-a-time";
import { daysHere } from "@/lib/progress";
import type { RecordOf } from "@/lib/records";
import { EVENING_SLOT } from "@/lib/reminders/slots";
import { useEverything } from "@/lib/use-everything";
import { ReviewEnd } from "./review-end";

type Row = RecordOf<"talk">;
const TITLES: Record<SundayPage, string> = { 1: "Your week", 2: "What happened", 3: "Where you stand", 4: "Next week" };
/** Longer than the questions usually take. After that the app asks its own. */
const ASK_MS = 65_000;
/** A new plan has asked for the four scores already. */
const SCORED_LATELY = 2;

/** Four short pages and an end. Every page is saved at once, so he can stop anywhere and go on on any device. */
export function ReviewDialog({ sunday, onClose }: { sunday: LocalDate; onClose(): void }) {
  const { all, put, isDeleted } = useStore();
  const { timeZone, times } = useSettings();
  const fixedId = useFixedId();
  const ai = useAi();
  const ask = useAskAll();
  const { attach, save } = useQuestions();
  const everything = useEverything();
  const profiles = useRecords("profiles");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const now = sundayNow(useRecords("talk"), sunday);
  const [today] = useState(() => localDate(new Date(), timeZone));
  /** The page he has just sent. It stays while its answers are saved one after the other. */
  const [sending, setSending] = useState<{ page: SundayPage; rows: Row[] } | null>(null);
  const [wait, setWait] = useState<{ until: number; end(): void } | null>(null);
  /** Nothing more to ask, for example because he has deleted the questions. */
  const [over, setOver] = useState(false);
  const scoring = useScoring();
  const task = useTask(sunday);
  /** In the evening it takes the place of closing the day. Decided when it opens, so nothing moves on the page. */
  const [asksTask] = useState(() => {
    const at = new Date();
    return eveningDate(at, timeZone) === sunday && (today !== sunday || localMinutes(at, timeZone) >= times[EVENING_SLOT]) && task.said === null;
  });
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // Hard words: help is open, and the week can wait.
  const leave = useEffectEvent(onClose);
  const { paused } = ai;
  useEffect(() => {
    if (paused && !sending) leave();
  }, [paused, sending]);

  const nowOf = () => sundayNow(all("talk"), sunday);
  const has = (page: SundayPage) => all("talk").some((t) => t.kind === "sunday" && t.local_date === sunday && NUMBERS[page].includes(t.n ?? 0));

  /** True if at least one of them is new. */
  async function add(page: SundayPage, questions: Question[]): Promise<boolean> {
    const room = [...NUMBERS[page]];
    for (const { question, about } of questions) {
      // The same question is one row on both devices, and two different ones never share a row.
      const id = await fixedId("talk", `sunday:${sunday}:${question}`);
      if (!room.length || isDeleted("talk", id) || all("talk").some((t) => t.id === id)) continue;
      await put("talk", { id, kind: "sunday", local_date: sunday, n: room.shift(), question, about });
    }
    return room.length < NUMBERS[page].length;
  }

  /** The app's own questions for a page. */
  const own = (page: SundayPage) =>
    ownQuestions(page, {
      week: weekOf(sunday, all("mood_checks")),
      focus: focusOf(sprint),
      sunday,
      monthly: isMonthly(all("talk"), daysHere(everything, timeZone), sunday),
    });

  /** From the AI, by all he told. False without an answer, "stop" when help is open. It is saved also when he closed this meanwhile. */
  const asked = (page: 2 | 3) =>
    oneAtATime("sunday", `${sunday}:${page}:${toldSoFar(all("talk"), null)}`, async (): Promise<boolean | "stop"> => {
      const got = await ask((from) => sundayAsk(from, localDate(new Date(), timeZone), sunday, page));
      if (!got) return false;
      if (got.danger) return got.waits && "stop";
      // He did not wait, or his other device was quicker.
      if (has(page)) return true;
      const { read, ask: sent } = got.made;
      return add(
        page,
        got.answer.questions.map(({ question, about }) => {
          const id = about && about.n <= sent.lines.length ? read[about.n - 1] : null;
          const text = id && all("mood_checks").find((c) => c.id === id)?.note;
          return { question, about: text ? originOf(about!.words, { table: "mood_checks", id, text }) : null };
        }),
      );
    });

  /** The next page that has something to ask. After the last one the end shows by itself. */
  async function goOn() {
    for (let { page } = nowOf(); page <= PAGES; page++) {
      if (nowOf().open.length) return;
      const ours = page as SundayPage;
      if ((ours === 2 || ours === 3) && ai.on && navigator.onLine) {
        const gaveUp = new Promise<false>((done) => setWait({ until: Date.now() + ASK_MS, end: () => done(false) }));
        const got = await Promise.race([asked(ours).catch(() => false as const), gaveUp]);
        if (!here.current) return;
        setWait(null);
        if (got === "stop") return onClose();
        if (got) return;
      }
      if (await add(ours, own(ours))) return;
    }
    setOver(true);
  }

  const busy = useRef(false);
  async function during(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  }
  // The first page, or he comes back between two of them.
  const arrive = useEffectEvent(() => {
    if (!now.open.length && now.page <= PAGES) void during(goOn);
  });
  useEffect(() => arrive(), []);

  const page = sending ?? (now.open.length ? { page: now.page as SundayPage, rows: now.open } : null);
  const scores = page?.page === 3 && scoringDue(profiles, { sunday: addDays(sunday, -SCORED_LATELY), today, sprint });

  const send = (enough: boolean) =>
    during(async () => {
      if (!page) return;
      setSending(page);
      const saved = await save(page.rows);
      if (saved && scores && !enough) await scoring.save();
      if (saved && enough && !has(4)) {
        // The last page is behind him, on all his devices.
        const id = await fixedId("talk", `sunday:${sunday}:${CHANGE}`);
        await put("talk", { id, kind: "sunday", local_date: sunday, n: NUMBERS[4][0], question: CHANGE, skipped: true });
      }
      setSending(null);
      if (saved && !enough) await goOn();
    });

  const atEnd = !page && !wait && (now.page > PAGES || over);
  return (
    <Dialog page open onClose={onClose} title={wait ? "One moment" : page ? TITLES[page.page] : "Your week"}>
      {wait ? (
        <Moment waiting until={wait.until} onGiveUp={wait.end}>
          {`${AI_NAME[reader(ai.who, ai.seen) === "gemini" ? "gemini" : "claude"]} is reading your week. This can take half a minute.`}
        </Moment>
      ) : page ? (
        <div key={page.page}>
          <Bar share={page.page / PAGES} />
          <p className="mt-2 mb-6 text-[15px] text-muted">{`Page ${page.page} of ${PAGES}. Leave empty what you don't want to answer.`}</p>
          {page.page === 1 && asksTask && <TaskSaid {...task} />}
          <Questions rows={page.rows} attach={attach} above={(row) => <About row={row} today={today} />} />
          {scores && (
            <section aria-labelledby="four-scores" className="mt-9 border-t border-line pt-7">
              <h3 id="four-scores" className="mb-5 text-xl font-semibold">
                Your four areas today
              </h3>
              {scoring.fields}
            </section>
          )}
          <Buttons off={!!sending} onNext={() => send(false)} onEnough={page.page < PAGES ? () => send(true) : undefined} />
        </div>
      ) : (
        atEnd && <ReviewEnd sunday={sunday} today={today} onDone={onClose} />
      )}
    </Dialog>
  );
}

/** The sentence of his that a question is about. It is looked up, so it is gone once he has deleted the entry. */
function About({ row, today }: { row: Row; today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const said = row.about && saidIn(row.about, { checks, talk: [], settings: undefined });
  if (!said) return null;
  return (
    <div className="mb-3">
      <p className="text-[15px] text-muted">{said.day ? `You wrote on ${pageDay(said.day, today)}` : "You wrote"}</p>
      <q className="font-his break-words">{said.words}</q>
    </div>
  );
}
