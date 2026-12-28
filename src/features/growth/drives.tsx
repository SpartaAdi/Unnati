"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { useAi } from "@/features/coach/coach-provider";
import { EntryList } from "@/features/entries/entry-list";
import { PRESS } from "@/features/today/for-today";
import { decide, type Drive, driveFor, type Driver, drivers, quoteOf, thenAndNow } from "@/lib/coach/drives";
import { sameThought } from "@/lib/coach/origin";
import { linesOf } from "@/lib/coach/facts";
import { PLAYBOOK } from "@/lib/coach/playbook";
import { planFor } from "@/lib/coach/tally";
import { lastSunday, rowOf } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { useNow } from "@/lib/use-now";
import { WeekQuestion } from "./week-question";
import { long, times, whereAndWhen } from "./words";

type Sprint = RecordOf<"sprints">;
interface Undo {
  drive: Drive;
  /** What stood in the plan for this pattern. */
  belief: { from: string; to: string } | null;
}

/** Why the same things keep coming up. It looks back from the last Sunday, so it stands still all week. */
export function Drives() {
  const now = useNow();
  const { timeZone } = useSettings();
  const { paused } = useAi();
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const profiles = useRecords("profiles");
  const evenings = useRecords("evenings");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const [open, setOpen] = useState(false);
  // His profile says it better, once it does.
  const known = linesOf(useRecords("facts")).drives.now.length > 0;
  if (!now || paused || known || !checks.some((c) => c.side === "tough" && !c.is_private)) return null;

  const sunday = lastSunday(now, timeZone, evenings);
  const all = drivers({ checks, situations, timeZone }, sunday);
  const shown = all.flatMap((driver) => {
    const drive = driveFor(driver, { profiles, checks, sprint }, sunday);
    return drive ? [{ driver, drive }] : [];
  });
  const opens = (label: string) => (
    <Button variant="quiet" className="mt-3" onClick={() => setOpen(true)}>
      {label}
    </Button>
  );
  return (
    <section aria-labelledby="drives">
      <h2 id="drives" className="text-xl font-semibold">
        What drives me
      </h2>
      {shown.length > 0 ? (
        <>
          <p className="mt-2 font-semibold">{shown.map(({ driver }) => PLAYBOOK[driver.pattern].name).join(", ")}</p>
          {opens("Look closer")}
        </>
      ) : (
        <>
          <p className="mt-2 text-muted">
            {all.length
              ? "Nothing else this week."
              : "This starts after three hard moments of the same kind, on three days. It changes once a week, after Sunday."}
          </p>
          {/* What he once answered can always be changed or deleted. */}
          {profiles.some((p) => p.interview?.at(-1)?.answer) && opens("My answers")}
        </>
      )}
      <Dialog page reading open={open} onClose={() => setOpen(false)} title="What drives me">
        <Page sunday={sunday} shown={shown} sprint={sprint} />
        <ThenAndNow sunday={sunday} />
        <WeekQuestion sunday={sunday} />
      </Dialog>
    </section>
  );
}

function Page({ sunday, shown, sprint }: { sunday: LocalDate; shown: { driver: Driver; drive: Drive }[]; sprint: Sprint | null }) {
  const { all, put } = useStore();
  const putDay = usePutDay();
  const [undo, setUndo] = useState<Undo | null>(null);

  const place = (pattern: string) => sprint?.feeling_shifts?.findIndex((s) => s.from === pattern) ?? -1;
  const beliefOf = (pattern: string) => sprint?.belief_shifts?.[place(pattern)] ?? null;
  /** The thought of a pattern in his plan, if the plan has that pattern. */
  async function toPlan(pattern: string, belief: { from: string; to: string }) {
    if (!sprint || place(pattern) < 0) return;
    const beliefs = (sprint.feeling_shifts ?? []).map((_, i) => sprint.belief_shifts?.[i] ?? { from: "", to: "" });
    await put("sprints", { id: sprint.id, belief_shifts: beliefs.with(place(pattern), belief) });
  }
  const say = (drive: Drive, mine?: boolean | null) =>
    putDay("profiles", sunday, { beliefs: decide(rowOf(all("profiles"), sunday)?.beliefs ?? [], drive, mine) });

  async function mine(drive: Drive) {
    setUndo(null);
    if (drive.mine) return say(drive, null);
    await say(drive, true);
    await toPlan(drive.pattern, { from: drive.thought, to: drive.truer });
  }
  async function notMine(drive: Drive) {
    const belief = beliefOf(drive.pattern);
    const standsThere = !!belief && sameThought(belief.from, drive.thought);
    setUndo({ drive, belief: standsThere ? belief : null });
    await say(drive, false);
    if (standsThere) await toPlan(drive.pattern, { from: "", to: "" });
  }
  async function bringBack({ drive, belief }: Undo) {
    setUndo(null);
    await say(drive, drive.mine);
    if (belief) await toPlan(drive.pattern, belief);
  }

  return (
    <>
      {undo && (
        <p role="status" className="mb-6 flex items-center justify-between gap-4 rounded-[20px] bg-soft py-1 pr-2 pl-5">
          {`"${PLAYBOOK[undo.drive.pattern].name}" is off this page.`}
          <button type="button" onClick={() => bringBack(undo)} className="min-h-11 px-3 font-semibold">
            Undo
          </button>
        </p>
      )}
      <div className="flex flex-col gap-8">
        {shown.map(({ driver, drive }) => (
          <One
            key={driver.pattern}
            driver={driver}
            drive={drive}
            next={planFor(driver.pattern, sprint)}
            onMine={() => mine(drive)}
            onNotMine={() => notMine(drive)}
          />
        ))}
      </div>
    </>
  );
}

const count = (n: number, what: string) => (n ? `${times(n)} I ${what}.` : "");
const quiet = "min-h-11 font-semibold text-muted";

function One({
  driver,
  drive,
  next,
  onMine,
  onNotMine,
}: {
  driver: Driver;
  drive: Drive;
  next: string;
  onMine(): void;
  onNotMine(): void;
}) {
  const id = useId();
  const checks = useRecords("mood_checks");
  const profiles = useRecords("profiles");
  const [list, setList] = useState<"all" | "proof" | null>(null);
  const toggle = (which: "all" | "proof") => setList(list === which ? null : which);
  const quote = quoteOf(drive.origin, checks, profiles);
  const { said, calm } = driver.proof;
  const where = whereAndWhen(driver.place, driver.part);
  const setsOff = [drive.trigger?.replace(/\.$/, ""), where].filter(Boolean).join(". ");
  return (
    <article aria-labelledby={id} className="border-b border-soft pb-8 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 id={id} className="text-xl font-semibold">
          {PLAYBOOK[driver.pattern].name}
        </h3>
        <button type="button" aria-expanded={list === "all"} onClick={() => toggle("all")} className={quiet}>
          {`${times(driver.times)} in 30 days`}
        </button>
      </div>
      {list === "all" && <EntryList ids={driver.entries} title="These moments" titled={false} />}
      <dl className="mt-2 flex flex-col gap-3 text-[17px] leading-snug">
        {setsOff && <Line name="Sets it off">{setsOff}</Line>}
        <Line name="The thought">
          <strong className="font-semibold">{drive.thought}</strong>
        </Line>
        {drive.does && <Line name="What I do">{drive.does}</Line>}
        {driver.hours !== null && <Line name="What it costs">{`It stays with me for about ${long(driver.hours)}`}</Line>}
        {quote && (
          <Line name="May come from">
            You wrote: <q className="font-his">{quote}</q>
          </Line>
        )}
        <Line name="Truer">
          <strong className="font-semibold">{drive.truer}</strong>
        </Line>
        {said.length + calm.length > 0 && (
          <Line name="Proof">
            {[count(said.length, "said it the same day"), count(calm.length, "met it calmly")].filter(Boolean).join(" ")}{" "}
            <button type="button" aria-expanded={list === "proof"} onClick={() => toggle("proof")} className={`block ${quiet}`}>
              Show them
            </button>
          </Line>
        )}
      </dl>
      {list === "proof" && <EntryList ids={[...said, ...calm]} title="Proof" titled={false} />}
      <dl className="mt-3 text-[17px] leading-snug">
        <Line name="Try next">{next}</Line>
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button type="button" aria-pressed={!!drive.mine} onClick={onMine} className={PRESS}>
          That&apos;s me
        </button>
        <button type="button" onClick={onNotMine} className={`px-4 ${quiet}`}>
          Not me
        </button>
      </div>
    </article>
  );
}

export function ThenAndNow({ sunday, since }: { sunday: LocalDate; since?: LocalDate }) {
  const { timeZone } = useSettings();
  const found = thenAndNow(useRecords("situations"), timeZone, sunday, since);
  if (!found) return null;
  const { hours, same } = found;
  return (
    <section aria-labelledby="then-and-now" className="mt-8">
      <h3 id="then-and-now" className="text-xl font-semibold">
        Then and now
      </h3>
      {hours && <p className="mt-2">{`Hard moments stayed for ${long(hours[0])}. Now ${long(hours[1])}.`}</p>}
      {same && (
        <p className="mt-2">
          {`When I chose to say it, I said it the same day: ${same[0].join(" of ")}. Now ${same[1].join(" of ")}.`}
        </p>
      )}
    </section>
  );
}
