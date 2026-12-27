"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { reader, useAi } from "@/features/coach/coach-provider";
import { useNewLines, useTold } from "@/features/talk/use-told";
import { PRESS } from "@/features/today/for-today";
import { Moment } from "@/features/write/reply";
import { aside } from "@/features/write/views";
import { linesOf, type Part, PART_KEYS, PARTS, saidIn } from "@/lib/coach/facts";
import { pageDay } from "@/lib/coach/journal";
import { AI_NAME } from "@/lib/coach/who";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate, monthsLabel } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { readDraft } from "@/lib/store/drafts";
import { useNow } from "@/lib/use-now";
import { ToldList } from "./told-list";

type Fact = RecordOf<"facts">;
/** Longer than a whole profile usually takes. */
const WRITE_MS = 125_000;
/** On a card, or in a list he reads in a minute. */
const MOST = 300;

/** Everything the app knows about him, line by line. He has the last word on each. */
export function ProfileDialog({ write, onClose, onPlan }: { write: boolean; onClose(): void; onPlan(): void }) {
  return (
    <Dialog page reading open onClose={onClose} title="My profile">
      <Profile write={write} onPlan={onPlan} />
    </Dialog>
  );
}

function Profile({ write, onPlan }: { write: boolean; onPlan(): void }) {
  const facts = useRecords("facts");
  const planned = useRecords("sprints").some((s) => s.status === "active");
  const { all, put } = useStore();
  const { who, on, paused, seen } = useAi();
  const newLines = useNewLines();
  const { addMore } = useTold();
  const [wait, setWait] = useState(() => (write && on ? { until: Date.now() + WRITE_MS } : null));
  const [note, setNote] = useState<{ text: string; again: boolean } | null>(null);
  // Half a text is there again, also one from a question that he left out on his other device.
  const [more, setMore] = useState(() => !!readDraft("tell-more")?.text);
  const [told, setTold] = useState(false);
  const [undo, setUndo] = useState<Fact | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  function done(got: Awaited<ReturnType<typeof newLines>>) {
    if (!here.current) return;
    setWait(null);
    if (!got) return setNote({ text: "No answer this time. Nothing you told me is lost.", again: true });
    if (got.lost) return setNote({ text: "I left out what I could not find in your own words.", again: true });
    if (!got.added) setNote({ text: "Nothing new this time.", again: !all("facts").length });
  }
  /** The lines are saved also when he does not wait, or closes this. */
  const run = () => void newLines().catch(() => null).then(done);
  function ask() {
    setNote(null);
    if (!on) return;
    setWait({ until: Date.now() + WRITE_MS });
    run();
  }
  const arrive = useEffectEvent(() => {
    if (wait) run();
  });
  useEffect(() => arrive(), []);

  const lines = linesOf(facts);
  const name = AI_NAME[reader(who, seen) === "gemini" ? "gemini" : "claude"];
  return (
    <>
      {wait && (
        <div className="mb-8">
          <Moment
            waiting
            until={wait.until}
            onGiveUp={() => {
              setWait(null);
              setNote({ text: "The lines come by themselves when they are ready.", again: false });
            }}
          >
            {`${name} is writing down what it understood. This can take a minute or two.`}
          </Moment>
        </div>
      )}
      {note && (
        <div role="status" className="mb-8">
          <p>{note.text}</p>
          {note.again && !paused && (
            <Button variant="quiet" className="mt-3" onClick={ask}>
              Try again
            </Button>
          )}
        </div>
      )}
      {undo && (
        <p role="status" className="mb-6 flex items-center justify-between gap-4 rounded-[20px] bg-soft py-1 pr-2 pl-5">
          That line is off your profile.
          <button
            type="button"
            onClick={() => {
              void put("facts", { id: undo.id, mine: undo.mine });
              setUndo(null);
            }}
            className="min-h-11 px-3 font-semibold"
          >
            Undo
          </button>
        </p>
      )}
      {facts.length > 0 && <p className="mb-5 text-muted">Tap a line to see your own words behind it, or to change it.</p>}
      {!paused && (
        <div className="mb-8">
          {more ? (
            <LongText
              draftKey="tell-more"
              label="Tell me more"
              hint="Anything I should know about you."
              buttons={({ submit, empty, tooLong }) => (
                <div className="flex flex-wrap gap-3">
                  <Button
                    disabled={empty || tooLong}
                    onClick={() =>
                      submit(async (text) => {
                        await addMore(text);
                        setMore(false);
                        ask();
                      })
                    }
                  >
                    Save
                  </Button>
                  <Button variant="quiet" onClick={() => setMore(false)}>
                    Later
                  </Button>
                </div>
              )}
            />
          ) : (
            <Button variant="quiet" onClick={() => setMore(true)}>
              Tell me more
            </Button>
          )}
        </div>
      )}
      <div className="parts">
        {PART_KEYS.map((part) => (
          <PartOf key={part} part={part} {...lines[part]} onNotMe={setUndo} />
        ))}
        {!planned && !paused && !wait && (
          <div>
            <p className="text-muted">Now one thing to work on, for the next 30 days.</p>
            <Button className="mt-4" onClick={onPlan}>
              Make my 30 days
            </Button>
          </div>
        )}
        {told ? (
          <ToldList />
        ) : (
          <div>
            <button type="button" onClick={() => setTold(true)} className={aside}>
              What you told me
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function PartOf({ part, now, before, onNotMe }: { part: Part; now: Fact[]; before: Fact[]; onNotMe(fact: Fact): void }) {
  const id = useId();
  const { put } = useStore();
  const [adding, setAdding] = useState(false);
  const [showBefore, setShowBefore] = useState(false);
  const fresh = now.filter((f) => f.mine === null);
  return (
    <section aria-labelledby={id}>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h3 id={id} className="text-xl font-semibold">
          {PARTS[part].title}
        </h3>
        <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} className={`-mr-2 px-2 ${aside}`}>
          Add
        </button>
      </div>
      {fresh.length > 1 && (
        <button
          type="button"
          onClick={async () => {
            for (const f of fresh) await put("facts", { id: f.id, mine: true });
          }}
          className={`mt-1 ${PRESS}`}
        >
          All of this is me
        </button>
      )}
      {now.length > 0 && (
        <ul>
          {now.map((fact) => (
            <One key={fact.id} fact={fact} onNotMe={onNotMe} />
          ))}
        </ul>
      )}
      {adding && (
        <div className="mt-4">
          <LongText
            draftKey={`fact:${part}`}
            label={part === "drives" ? "A thought that keeps coming back" : "In your own words"}
            max={MOST}
            onSubmit={async (line) => {
              await put("facts", { part, line, more: null, sources: [], mine: true, until: null });
              setAdding(false);
            }}
          />
        </div>
      )}
      {before.length > 0 && (
        <>
          <button type="button" aria-expanded={showBefore} onClick={() => setShowBefore(!showBefore)} className={`mt-2 ${aside}`}>
            Before
          </button>
          {showBefore && (
            <ul>
              {before.map((f) => (
                <li key={f.id} className="border-b border-soft py-3 last:border-b-0">
                  <p className="break-words text-muted">{f.line}</p>
                  <div className="flex flex-wrap items-center justify-between gap-x-4">
                    <p className="text-[15px] text-muted">{monthsLabel(f.local_date, f.until!)}</p>
                    <button type="button" onClick={() => put("facts", { id: f.id, until: null })} className={aside}>
                      True again
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** One line. A tap shows where it comes from, and what he can do with it. */
function One({ fact, onNotMe }: { fact: Fact; onNotMe(fact: Fact): void }) {
  const { put, remove } = useStore();
  const { timeZone } = useSettings();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const { id, line, more, mine } = fact;
  if (editing)
    return (
      <li className="border-b border-soft py-4 last:border-b-0">
        <LongText
          draftKey={`line:${id}`}
          initialText={line!}
          label="In your own words"
          max={MOST}
          buttons={({ submit, empty, tooLong }) => (
            <div className="flex gap-3">
              <Button
                disabled={empty || tooLong}
                onClick={() =>
                  submit(async (text) => {
                    // From now on it is his line: no source, and nothing changes it but he.
                    if (text !== line) await put("facts", { id, line: text, sources: [], mine: true });
                    setEditing(false);
                    setOpen(false);
                  })
                }
              >
                Save
              </Button>
              <Button variant="quiet" onClick={() => setEditing(false)}>
                Back
              </Button>
            </div>
          )}
        />
      </li>
    );
  return (
    <li className="border-b border-soft py-2 last:border-b-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 w-full py-1 text-left break-words">
        {line}
      </button>
      {more && (
        <dl className="mt-1 mb-2 flex flex-col gap-2 text-[17px] leading-snug">
          {more.trigger && <Line name="Sets it off">{more.trigger}</Line>}
          {more.does && <Line name="What I do">{more.does}</Line>}
          <Line name="Truer">
            <strong className="font-semibold">{more.truer}</strong>
          </Line>
        </dl>
      )}
      {mine === null && (
        <div className="mt-1 mb-2 flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => put("facts", { id, mine: true })} className={PRESS}>
            That&apos;s me
          </button>
          <button
            type="button"
            onClick={() => {
              onNotMe(fact);
              void put("facts", { id, mine: false });
            }}
            className={`px-4 ${aside}`}
          >
            Not me
          </button>
        </div>
      )}
      {open && (
        <div className="mb-2">
          <Sources fact={fact} />
          {sure && <p className="mt-3 font-semibold">Delete this for good?</p>}
          <div className="flex flex-wrap gap-x-6">
            {!sure && (
              <>
                <button type="button" onClick={() => setEditing(true)} className={aside}>
                  Edit
                </button>
                <button type="button" onClick={() => put("facts", { id, until: localDate(new Date(), timeZone), mine: true })} className={aside}>
                  No longer true
                </button>
              </>
            )}
            <button type="button" onClick={() => (sure ? void remove("facts", id) : setSure(true))} className={aside}>
              Delete
            </button>
            {sure && (
              <button type="button" onClick={() => setSure(false)} className={aside}>
                Keep it
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function Sources({ fact }: { fact: Fact }) {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const talk = useRecords("talk");
  const settings = useRecords("app_settings")[0];
  if (!fact.sources?.length) return <p className="text-[15px] text-muted">Your own words</p>;
  const said = fact.sources.flatMap((origin) => saidIn(origin, { checks, talk, settings }) ?? []);
  // Two places can be in one sentence.
  const once = said.filter((s, i) => said.findIndex((other) => other.words === s.words) === i);
  if (!once.length) return <p className="text-[15px] text-muted">Those words are private now, or you have changed them.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {once.map(({ words, day }) => (
        <li key={words}>
          <p className="text-[15px] text-muted">{day && now ? `You wrote on ${pageDay(day, localDate(now, timeZone))}` : "You told me about yourself"}</p>
          <q className="font-his break-words">{words}</q>
        </li>
      ))}
    </ul>
  );
}
