"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { reader, useAi } from "@/features/coach/coach-provider";
import { useAskCard } from "@/features/coach/use-ask-card";
import { useKeepProofs } from "@/features/coach/use-keep-proofs";
import { ThenAndNow } from "@/features/growth/comes-up";
import { Steps } from "@/features/growth/ladder";
import { useLevels } from "@/features/growth/use-levels";
import { useKeepLines, useTexts } from "@/features/talk/use-keep-lines";
import { useAskAll } from "@/features/talk/use-told";
import { PRESS } from "@/features/today/for-today";
import { Moment } from "@/features/write/reply";
import { ABILITIES, isAbility, levelsNow, levelText } from "@/lib/coach/abilities";
import { MOST_NEW, type ReviewAnswer } from "@/lib/coach/asks";
import { newOnes, saidIn } from "@/lib/coach/facts";
import { reviewAsk } from "@/lib/coach/material";
import { type Origin, originOf } from "@/lib/coach/origin";
import { withChange } from "@/lib/coach/sprint";
import { isMonthly, levelsUp, NUMBERS } from "@/lib/coach/sunday";
import { toldSoFar } from "@/lib/coach/talk";
import { daySummary } from "@/lib/coach/tally";
import { betterTime, isAnswered, rowOf, weekOf } from "@/lib/coach/week";
import { AI_NAME } from "@/lib/coach/who";
import { useFixedId, usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, clockLabel, dateLabel, eveningDate, type LocalDate, localDate } from "@/lib/day";
import { oneAtATime } from "@/lib/one-at-a-time";
import { daysHere } from "@/lib/progress";
import type { RecordOf } from "@/lib/records";
import { savedTimes, type Times } from "@/lib/reminders/slots";
import { useEverything } from "@/lib/use-everything";
import { useSaveWeek } from "./use-review";
import { WeekText } from "./week-text";

/** A little longer than the longest answer may take. */
const REVIEW_MS = 125_000;
/** After "Leave it" the same question stays away this long. */
const QUIET_DAYS = 28;
/** The rest waits in his profile. */
const MOST_LINES = 5;

/** What the week adds up to, and what he decides about it. The AI's part comes by itself, or not at all. */
export function ReviewEnd({ sunday, today, onDone }: { sunday: LocalDate; today: LocalDate; onDone(): void }) {
  const { all } = useStore();
  const { timeZone } = useSettings();
  const { on, who, seen } = useAi();
  const putDay = usePutDay();
  const askCard = useAskCard();
  const saveWeek = useSaveWeek(sunday);
  const review = useAskReview(sunday);
  const week = rowOf(useRecords("profiles"), sunday)?.week;
  const answered = isAnswered(week);
  // A week from the older app speaks of a pattern here.
  const change = isAbility(week?.change?.ability) ? week.change : null;
  const written = weekOf(sunday, useRecords("mood_checks"));
  const [wait, setWait] = useState(() => (on && !answered && navigator.onLine ? { until: Date.now() + REVIEW_MS } : null));
  const [late, setLate] = useState(false);
  const mine = useRecords("talk").find((t) => t.kind === "sunday" && t.local_date === sunday && t.n === NUMBERS[4][0] && t.answer)?.answer;
  const here = useRef(true);
  const arrive = useEffectEvent(() => {
    if (wait) void review().catch(() => {}).then(() => here.current && setWait(null));
  });
  useEffect(() => {
    here.current = true;
    arrive();
    return () => {
      here.current = false;
    };
  }, []);

  if (wait && !answered)
    return (
      <Moment
        waiting
        until={wait.until}
        onGiveUp={() => {
          setWait(null);
          setLate(true);
        }}
      >
        {`${AI_NAME[reader(who, seen) === "gemini" ? "gemini" : "claude"]} is putting your week together. This can take a minute or two.`}
      </Moment>
    );

  async function done() {
    await saveWeek({ done: true });
    // On the Sunday itself the day is closed with it, and Monday's card is made.
    if (eveningDate(new Date(), timeZone) === sunday) {
      if (!all("evenings").some((e) => e.local_date === sunday)) await putDay("evenings", sunday, { is_private: false });
      void askCard(addDays(sunday, 1)).catch(() => {});
    }
    onDone();
  }
  return (
    <>
      {late && !answered && (
        <p role="status" className="mb-6 text-muted">
          What it adds up to comes by itself. You find it in Growth, under &quot;My weeks&quot;.
        </p>
      )}
      <p className="mb-6 text-muted">{written.length ? daySummary(written) : "That was your week."}</p>
      <div className="parts">
        <WeekText sunday={sunday} />
        {(mine || change) && (
          <section aria-labelledby="next-week">
            <h3 id="next-week" className="text-xl font-semibold">
              Next week
            </h3>
            {mine && <p className="mt-2 whitespace-pre-wrap break-words font-his">{mine}</p>}
            {change && <Change change={change} used={!!week?.used} onUsed={() => saveWeek({ used: true })} />}
          </section>
        )}
        <Closed ids={week?.closed ?? []} today={today} />
        <NewLines />
        <Up sunday={sunday} />
        <Pair pair={week?.pair ?? null} today={today} />
        <Better sunday={sunday} today={today} put={saveWeek} moved={week?.moved} />
      </div>
      <Button className="mt-9" onClick={done}>
        Done
      </Button>
    </>
  );
}

/** Asks what the week adds up to, once for both devices, and saves what comes back in its places. */
function useAskReview(sunday: LocalDate) {
  const { all } = useStore();
  const { timeZone } = useSettings();
  const fixedId = useFixedId();
  const ask = useAskAll();
  const keep = useKeepLines();
  const keepProofs = useKeepProofs();
  const textsOf = useTexts();
  const saveWeek = useSaveWeek(sunday);
  const everything = useEverything();
  const answered = () => isAnswered(rowOf(all("profiles"), sunday)?.week);
  return () =>
    oneAtATime("review", `${sunday}:${toldSoFar(all("talk"), all("app_settings")[0]?.memory)}`, async () => {
      const pair = isMonthly(all("talk"), daysHere(everything, timeZone), sunday);
      const got = await ask((from) => (answered() ? null : reviewAsk(from, localDate(new Date(), timeZone), sunday, pair)));
      if (!got || got.danger || answered()) return;
      const { noticed, worked, change, lines, closed, proofs, pair: found } = got.answer;
      const { read, facts = [], ask: request } = got.made;
      const sent = { lines: request.lines.length, read };
      const closing = closed.flatMap((n) => facts[n - 1] ?? []);
      const places = await Promise.all(Array.from({ length: MOST_NEW }, (_, i) => fixedId("facts", `week:${sunday}:${i}`)));
      await keep(lines, sent, places, closing);
      await keepProofs(proofs, read);
      const texts = textsOf(sent);
      const place = ({ in: list, n, words }: NonNullable<ReviewAnswer["pair"]>["then"]): Origin | null => {
        const text = texts[list]?.[n - 1];
        return text ? originOf(words, text) : null;
      };
      const [then, now] = found ? [place(found.then), place(found.now)] : [null, null];
      await saveWeek({ noticed, worked, change, closed: closing, pair: then && now ? { then, now } : null, read });
    });
}

function Change({ change, used, onUsed }: { change: NonNullable<ReviewAnswer["change"]>; used: boolean; onUsed(): Promise<void> }) {
  const { put } = useStore();
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const next = sprint && withChange(sprint, change);
  if (!next && !used) return null;
  return (
    <div className="mt-4">
      <p className="text-muted">{`A new line for "${ABILITIES[change.ability].name}"`}</p>
      <p className="mt-1 break-words font-semibold">{change.how}</p>
      {used || !next ? (
        <p role="status" className="mt-2 text-muted">
          In my plan now
        </p>
      ) : (
        <Button
          variant="quiet"
          className="mt-3"
          onClick={async () => {
            await put("sprints", { id: sprint.id, ...next });
            await onUsed();
          }}
        >
          Put it in my plan
        </Button>
      )}
    </div>
  );
}

const row = "border-b border-soft py-3 last:border-b-0";

/** Lines of his profile that may be over. He says so, never the AI. */
function Closed({ ids, today }: { ids: string[]; today: LocalDate }) {
  const { put } = useStore();
  const facts = useRecords("facts");
  const [said, setSaid] = useState<string[]>([]);
  const lines = facts.filter((f) => ids.includes(f.id) && f.line && f.mine !== false && (!f.until || said.includes(f.id)));
  if (!lines.length) return null;
  const say = (id: string, until: LocalDate | null) => {
    setSaid((before) => [...before, id]);
    void put("facts", { id, until, mine: true });
  };
  return (
    <section aria-labelledby="maybe-over">
      <h3 id="maybe-over" className="text-xl font-semibold">
        Is this over?
      </h3>
      <ul className="mt-1">
        {lines.map(({ id, line, until }) => (
          <li key={id} className={row}>
            <p className="break-words">{line}</p>
            <div className="mt-2 flex flex-wrap gap-2.5">
              <button type="button" aria-pressed={!!until} onClick={() => say(id, today)} className={PRESS}>
                Yes, it&apos;s over
              </button>
              <button type="button" aria-pressed={!until && said.includes(id)} onClick={() => say(id, null)} className={PRESS}>
                Still true
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the week has added to his profile. It counts as his only once he has said so. */
function NewLines() {
  const { put } = useStore();
  const facts = useRecords("facts");
  /** What he has answered here stays where it is, so that nothing jumps under his finger. */
  const [said, setSaid] = useState<string[]>([]);
  const fresh = new Set([...newOnes(facts).map((f) => f.id), ...said]);
  const lines = facts.filter((f) => fresh.has(f.id) && f.line).slice(0, MOST_LINES);
  if (!lines.length) return null;
  const say = (fact: RecordOf<"facts">, mine: boolean) => {
    setSaid((before) => [...before, fact.id]);
    void put("facts", { id: fact.id, mine });
  };
  return (
    <section aria-labelledby="new-lines">
      <h3 id="new-lines" className="text-xl font-semibold">
        New in your profile
      </h3>
      <ul className="mt-1">
        {lines.map((fact) => (
          <li key={fact.id} className={row}>
            <p className="break-words">{fact.line}</p>
            <div className="mt-2 flex flex-wrap gap-2.5">
              <button type="button" aria-pressed={fact.mine === true} onClick={() => say(fact, true)} className={PRESS}>
                That&apos;s me
              </button>
              <button type="button" aria-pressed={fact.mine === false} onClick={() => say(fact, false)} className={PRESS}>
                Not me
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Only what went up. Nothing is said about the rest. */
function Up({ sunday }: { sunday: LocalDate }) {
  const now = useLevels();
  const settings = useRecords("app_settings")[0];
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const proofs = useRecords("proofs");
  const checks = useRecords("mood_checks");
  const up = levelsUp(now, levelsNow({ settings, sprint, proofs, checks, today: addDays(sunday, -7) }));
  if (!up.length) return null;
  return (
    <section aria-labelledby="levels-up">
      <h3 id="levels-up" className="text-xl font-semibold">
        One level up
      </h3>
      <ul className="mt-1">
        {up.map(({ ability, level }) => (
          <li key={ability} className={row}>
            <p className="font-semibold">{`${ABILITIES[ability].name}: level ${level}`}</p>
            <Steps level={level} className="mt-2 max-w-60" />
            <p className="mt-2">{levelText(ability, level)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Once a month: two sentences of his about the same thing, and how long hard moments stay. */
function Pair({ pair, today }: { pair: { then: Origin; now: Origin } | null; today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const talk = useRecords("talk");
  const settings = useRecords("app_settings")[0];
  const sides = pair && [pair.then, pair.now].map((origin) => saidIn(origin, { checks, talk, settings }));
  if (!sides?.every((side) => side !== null)) return null;
  return (
    <div>
      <h3 className="text-xl font-semibold">How you spoke of it, then and now</h3>
      {sides.map(({ words, day }, i) => (
        <div key={i} className="mt-3">
          <p className="text-[15px] text-muted">{day ? dateLabel(day) : i ? "Now" : "At the start"}</p>
          <q className="font-his break-words">{words}</q>
        </div>
      ))}
      <ThenAndNow until={today} />
    </div>
  );
}

function Better({ sunday, today, moved, put }: { sunday: LocalDate; today: LocalDate; moved: boolean | undefined; put: ReturnType<typeof useSaveWeek> }) {
  const { timeZone, times, change } = useSettings();
  const checks = useRecords("mood_checks");
  const left = useRecords("profiles").some((p) => p.week?.moved === false && p.local_date > addDays(today, -QUIET_DAYS) && p.local_date !== sunday);
  const better = left || moved !== undefined ? null : betterTime(checks, times, today, timeZone);
  if (!better) return null;
  return (
    <section aria-labelledby="better-time">
      <h3 id="better-time" className="text-xl font-semibold">
        A better time
      </h3>
      <p className="mt-2">
        {`Hard moments often come around ${clockLabel(better.around)}. Move the ${clockLabel(times[better.slot]!)} reminder to ${clockLabel(better.to)}?`}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          onClick={async () => {
            await change({ slot_times: savedTimes(times.with(better.slot, better.to) as Times) });
            await put({ moved: true });
          }}
        >
          Move it
        </Button>
        <Button variant="quiet" onClick={() => put({ moved: false })}>
          Leave it
        </Button>
      </div>
    </section>
  );
}
