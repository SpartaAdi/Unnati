"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips, Picks } from "@/components/ui/chips";
import { LongText } from "@/components/ui/long-text";
import { SideButtons } from "@/components/ui/side-buttons";
import {
  type Choice,
  CHOICES,
  FEELINGS,
  type Feeling,
  isPattern,
  type Pattern,
  PATTERN_KEYS,
  PLAYBOOK,
  RESET,
  type Side,
  STEPS,
} from "@/lib/coach/playbook";
import { choiceOrder, stepOrder } from "@/lib/coach/tally";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { linkedTo } from "@/lib/situations";
import { type As, type Saved, useCoach } from "./use-coach";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;

export const feelingOptions = (side: Side) => FEELINGS[side].map((f) => [f, f] as const);
const patternOptions = (keys: readonly Pattern[]) => keys.map((key) => [key, PLAYBOOK[key].name] as const);
export const aside = "min-h-11 font-semibold text-muted underline-offset-4 hover:underline";

/** The one box. The button that saves also says how it felt. */
export function Write({
  onSaved,
  onFeel,
  draftKey = "write",
  label = "Say it your way, or just tap how it feels.",
  as,
}: {
  onSaved(saved: Saved): void;
  onFeel(side: Side): void;
  draftKey?: string;
  label?: string;
  as?: As;
}) {
  const { save, understand } = useCoach();
  return (
    <LongText
      draftKey={draftKey}
      label={label}
      onReturn={(text) => {
        // Return again confirms, so the keyboard alone never decides how it felt.
        const side = understand(text, null).side ?? "good";
        document.querySelector<HTMLButtonElement>(`dialog[open] [data-side=${side}]`)?.focus();
      }}
      buttons={({ submit, empty, tooLong }) => (
        <SideButtons
          disabled={tooLong}
          onPick={(side) => (empty ? onFeel(side) : submit(async (text) => onSaved(await save(text, side, undefined, as))))}
        />
      )}
    />
  );
}

export function Feel({
  side,
  onPicked,
  onWrite,
  as,
}: {
  side: Side;
  onPicked(entry: Check): void;
  onWrite(): void;
  as?: As;
}) {
  const { tap } = useCoach();
  return (
    <>
      <Picks
        label="Feeling"
        options={feelingOptions(side)}
        onPick={async (feeling) => onPicked(await tap(side, feeling, as))}
      />
      <button type="button" onClick={onWrite} className={`mt-6 ${aside}`}>
        Write about it
      </button>
    </>
  );
}

/** Thirty seconds, picked by what has helped him before. */
export function Step({ check, onDone }: { check: Check; onDone(): void }) {
  const { change } = useCoach();
  const checks = useRecords("mood_checks");
  const [step] = useState(() => stepOrder(checks)[0]);
  const answer = async (lighter: boolean) => {
    await change(check, { review: { step, lighter } });
    onDone();
  };
  return (
    <>
      <p className="text-xl font-semibold">{STEPS[step].name}</p>
      <p className="mt-2 text-lg">{STEPS[step].how}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="quiet" onClick={() => answer(true)}>
          Lighter
        </Button>
        <Button variant="quiet" onClick={() => answer(false)}>
          Same
        </Button>
      </div>
      <button type="button" onClick={onDone} className={`mt-4 ${aside}`}>
        Skip
      </button>
    </>
  );
}

/** What it was about. The likeliest three first, all of them one tap away. */
export function About({ maybe, onPick }: { maybe: Pattern[]; onPick(pattern: Pattern | null): void }) {
  const [all, setAll] = useState(false);
  const few = maybe.slice(0, 3);
  const keys = all || !few.length ? [...few, ...PATTERN_KEYS.filter((k) => !few.includes(k))] : few;
  return (
    <>
      <Picks<Pattern> label="What it was about" options={patternOptions(keys)} onPick={onPick} />
      <button type="button" onClick={() => (keys === few ? setAll(true) : onPick(null))} className={`mt-4 ${aside}`}>
        {keys === few ? "Something else" : "None of these"}
      </button>
    </>
  );
}

/** Correcting what it understood. Every change is saved at once. */
export function Correct({ check, withSide }: { check: Check; withSide?: boolean }) {
  const { change } = useCoach();
  const [side, setSide] = useState<Side>(check.side ?? "tough");
  const about = isPattern(check.review?.pattern) ? check.review.pattern : null;
  return (
    <div className="flex flex-col gap-6">
      {withSide && (
        <SideButtons
          pressed={side}
          onPick={(next) => {
            setSide(next);
            void change(check, { side: next });
          }}
        />
      )}
      <Chips
        label="How it felt"
        options={feelingOptions(side)}
        value={(check.side === side ? check.emotion : null) as Feeling | null}
        onPick={(emotion) => change(check, { side, emotion })}
      />
      {side === "tough" && (
        <Chips
          label="What it was about"
          options={patternOptions(PATTERN_KEYS)}
          value={about}
          onPick={(pattern) => change(check, { side, review: { pattern } })}
        />
      )}
    </div>
  );
}

const useToday = () => {
  const { timeZone } = useSettings();
  return () => localDate(new Date(), timeZone);
};

/** One question, then three ways out. The one that has worked for him comes first. */
export function WaysOut({ check, onChoose, onClose }: { check: Check; onChoose(choice: Choice): void; onClose(): void }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const { put } = useStore();
  const [changing, setChanging] = useState(false);
  const pattern = isPattern(check.review?.pattern) ? check.review.pattern : null;
  const open = situations.find((s) => s.mood_check_id === check.id && s.status === "open");
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 text-muted">
        <span>{check.emotion ?? "Tough"}</span>
        <button type="button" aria-expanded={changing} onClick={() => setChanging(!changing)} className={aside}>
          {changing ? "That's right" : "Change"}
        </button>
      </p>
      {changing && (
        <div className="mb-8 mt-3">
          <Correct check={check} />
        </div>
      )}
      <p className="mt-2 text-xl font-semibold leading-snug">
        {pattern ? PLAYBOOK[pattern].ask : "What is the one thing that bothers you?"}
      </p>
      <div role="group" aria-label="Ways out" className="mt-6 flex flex-col gap-3">
        {choiceOrder(pattern, situations, checks).map((choice, i) => (
          <Button key={choice} variant={i ? "quiet" : "primary"} onClick={() => onChoose(choice)}>
            {CHOICES[choice]}
          </Button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-8">
        <button type="button" onClick={onClose} className={aside}>
          Later
        </button>
        <button
          type="button"
          onClick={async () => {
            if (open) await put("situations", { id: open.id, status: "closed", closed_at: new Date().toISOString() });
            onClose();
          }}
          className={aside}
        >
          Nothing to do
        </button>
      </div>
    </>
  );
}

type When = "today" | "tomorrow";
const WHEN: [When, string][] = [
  ["today", "Today"],
  ["tomorrow", "Tomorrow"],
];

/** Say it, or do one thing: his words, and when. */
export function Plan({
  situation,
  pattern,
  choice,
  onSaved,
}: {
  situation: Situation;
  pattern: Pattern | null;
  choice: "say" | "do";
  onSaved(): void;
}) {
  const { put } = useStore();
  const today = useToday();
  const [when, setWhen] = useState<When>("today");
  const play = pattern && PLAYBOOK[pattern];
  const ready = play ? (choice === "say" ? play.say : [play.action]) : [];
  return (
    <LongText
      draftKey={`${choice}:${situation.id}`}
      initialText={situation.choice === choice ? (situation.words ?? "") : ""}
      label={choice === "say" ? "Your words" : "Your one thing"}
      suggestions={ready}
      max={500}
      buttons={({ submit, empty, tooLong }) => (
        <div className="flex flex-col items-start gap-6">
          <Chips<When> label="When?" options={WHEN} value={when} onPick={setWhen} />
          <Button
            disabled={empty || tooLong}
            onClick={() =>
              submit(async (words) => {
                const due_on = when === "today" ? today() : addDays(today(), 1);
                await put("situations", { id: situation.id, choice, words, due_on, status: "open" });
                onSaved();
              })
            }
          >
            Save
          </Button>
        </div>
      )}
    />
  );
}

export function Planned({ situation, onClose }: { situation: Situation; onClose(): void }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(situation.words ?? "");
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <>
      <p className="whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 text-lg">{situation.words}</p>
      <p className="mt-4 text-muted">
        {situation.choice === "say" ? "I'll ask you if you said it." : "I'll ask you if you did it."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button onClick={onClose}>Done</Button>
        {situation.choice === "say" && (
          <Button variant="quiet" onClick={copy}>
            Copy
          </Button>
        )}
        <span role="status">{copied === "yes" ? "Copied" : copied === "no" ? "Hold the text to copy it." : ""}</span>
      </div>
    </>
  );
}

/** The 60-second reset. It stays open until he says it is gone. */
export function LetGo({ onClose }: { onClose(): void }) {
  return (
    <>
      <p className="text-muted">Hand on your heart. Read each line slowly.</p>
      <ol className="mt-5 flex flex-col gap-4 text-xl font-semibold leading-snug">
        {RESET.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <Button className="mt-8" onClick={onClose}>
        Done
      </Button>
    </>
  );
}

/** Real help from people, on every day it is needed. Works offline. */
export function Help({ onClose }: { onClose(): void }) {
  const call = "flex min-h-14 items-center justify-center rounded-[28px] px-6 text-lg font-semibold";
  return (
    <>
      <p className="text-lg">Please talk to someone now. Tele-MANAS is free, day and night, in many languages.</p>
      <div className="mt-6 flex flex-col gap-3">
        <a href="tel:14416" className={`${call} bg-action text-on-action`}>
          Call Tele-MANAS: 14416
        </a>
        <a href="tel:18008914416" className={`${call} bg-soft`}>
          1-800-891-4416
        </a>
      </div>
      <p className="mt-6">
        In danger right now?{" "}
        <a href="tel:112" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Call 112
        </a>
      </p>
      <p className="mt-2">You can also call someone you trust, and tell them what you wrote here.</p>
      <Button variant="quiet" className="mt-6" onClick={onClose}>
        Done
      </Button>
    </>
  );
}

export function Paused() {
  return (
    <>
      <p className="text-lg">No advice today. If it gets heavy, talk to someone.</p>
      <a
        href="tel:14416"
        className="mt-6 flex min-h-14 items-center justify-center rounded-[28px] bg-action px-6 text-lg font-semibold text-on-action"
      >
        Call Tele-MANAS: 14416
      </a>
    </>
  );
}

/** Same situation, new behaviour. Proof for the next hard day. */
export function Win({ note, from, onClose }: { note: string; from: string; onClose(): void }) {
  const { put } = useStore();
  return (
    <>
      <p className="whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 text-lg">{note}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          onClick={async () => {
            await put("wins", { note, situation_id: from, source: "suggested" });
            onClose();
          }}
        >
          Keep it as a win
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Not this one
        </Button>
      </div>
    </>
  );
}

export function Outcome({ situation, onClose }: { situation: Situation; onClose(): void }) {
  const { put } = useStore();
  const close = (outcome: string | null) =>
    put("situations", { id: situation.id, outcome, status: "closed", closed_at: new Date().toISOString() });
  return (
    <LongText
      draftKey={`outcome:${situation.id}`}
      label="How did it go?"
      buttons={({ submit, empty, tooLong }) => (
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={empty || tooLong}
            onClick={() =>
              submit(async (note) => {
                await close(note);
                await put("wins", { note, situation_id: situation.id, source: "suggested" });
                onClose();
              })
            }
          >
            Keep it as a win
          </Button>
          <Button
            variant="quiet"
            disabled={tooLong}
            onClick={() =>
              submit(async (note) => {
                await close(note || null);
                onClose();
              })
            }
          >
            Just close it
          </Button>
        </div>
      )}
    />
  );
}

/**
 * An entry that is already saved: read it, fix it, or delete it. The box starts from the entry as it was
 * when it was opened. `check` is how it is now, or nothing once another device has deleted it.
 */
export function Entry({
  opened,
  check,
  onSaved,
  onWays,
  onClose,
}: {
  opened: Check;
  check: Check | undefined;
  onSaved(saved: Saved): void;
  onWays(): void;
  onClose(): void;
}) {
  const { save } = useCoach();
  const { remove } = useStore();
  const situations = useRecords("situations");
  const wins = useRecords("wins");
  const linked = linkedTo(opened.id, { situations, wins });
  const [sure, setSure] = useState(false);
  const open = situations.some((s) => s.mood_check_id === opened.id && s.status === "open");
  const rest = [
    linked.some((l) => l.table === "situations") && "What is still open about it",
    linked.some((l) => l.table === "wins") && "The win you kept from it",
  ].filter(Boolean);
  return (
    <>
      <LongText
        draftKey={`entry:${opened.id}`}
        initialText={opened.note ?? ""}
        label="Your words"
        onSubmit={async (note) => {
          // Nothing changed here, so a newer version from another device must stay.
          if (note === (opened.note ?? "")) return onClose();
          onSaved(await save(note, (check ?? opened).side ?? "tough", check ?? opened));
        }}
      />
      {check && !check.is_private && (
        <div className="mt-8">
          <Correct check={check} withSide />
          {open && (
            <Button variant="quiet" className="mt-6" onClick={onWays}>
              Clear it
            </Button>
          )}
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-soft pt-5">
        {sure && (
          <p className="w-full font-semibold">
            {["Delete this for good?", rest.length > 0 && `${rest.join(" and ")} ${rest.length > 1 ? "go" : "goes"} too.`]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
        <Button
          variant="quiet"
          onClick={async () => {
            if (!sure) return setSure(true);
            for (const { table, id } of linked) await remove(table, id);
            await remove("mood_checks", opened.id);
            onClose();
          }}
        >
          Delete
        </Button>
        {sure && (
          <Button variant="quiet" onClick={() => setSure(false)}>
            Keep it
          </Button>
        )}
      </div>
    </>
  );
}
