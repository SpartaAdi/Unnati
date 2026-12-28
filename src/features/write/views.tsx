"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips, Picks } from "@/components/ui/chips";
import { LongText } from "@/components/ui/long-text";
import { goToSide, SideButtons } from "@/components/ui/side-buttons";
import { Tick } from "@/components/ui/tick";
import { useReplies } from "@/features/coach/replies";
import { GoodLines, ToughLines } from "@/features/coach/reply-lines";
import type { Todo } from "@/lib/coach/activities";
import {
  type Choice,
  CHOICES,
  isPattern,
  type Pattern,
  PATTERN_KEYS,
  PLAYBOOK,
  RESET,
  type Side,
  STEPS,
} from "@/lib/coach/playbook";
import { isPage } from "@/lib/coach/journal";
import { goodReply, toughReply } from "@/lib/coach/replies";
import { coachingPaused } from "@/lib/coach/safety";
import { choiceOrder, stepOrder } from "@/lib/coach/tally";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { isMeeting, linkedTo } from "@/lib/situations";
import { readDraft, writeDraft } from "@/lib/store/drafts";
import { useNow } from "@/lib/use-now";
import { AskBack } from "./ask-back";
import { Heard, useHowItSounds } from "./how-it-sounds";
import { AddFeeling, useFeelings } from "./feelings";
import { PageDay } from "./journal-page";
import { KEEP } from "./keep";
import { Fear, Pair, Proof } from "./proof";
import { TodoCard, useTodos } from "./todo-card";
import { type As, type Saved, useCoach } from "./use-coach";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;

const patternOptions = (keys: readonly Pattern[]) => keys.map((key) => [key, PLAYBOOK[key].name] as const);
export const aside = "min-h-11 font-semibold text-muted underline-offset-4 hover:underline";

/** The one box. The button that saves also says how it felt. */
export function Write({
  onSaved,
  onFeel,
  onJournal,
  draftKey = "write",
  label = "Say it your way, or just tap how it feels.",
  hint,
  ask,
  as,
  keep = false,
}: {
  onSaved(saved: Saved): void | Promise<void>;
  onFeel(side: Side): void;
  /** Only in the box itself: to the page for his journal. */
  onJournal?(): void;
  draftKey?: string;
  label?: string;
  hint?: string;
  /** Above Good and Tough, where they answer a question of their own. */
  ask?: string;
  /** As a function: looked up when he saves, because a box can stay open past midnight. */
  as?: As | (() => As);
  /** It is about something that stays here, so this stays here too unless he says otherwise. */
  keep?: boolean;
}) {
  const { save, understand } = useCoach();
  const [kept, setKept] = useState(keep);
  return (
    <LongText
      ownCheck
      draftKey={draftKey}
      label={label}
      hint={hint}
      onReturn={(text) => goToSide(understand(text, null).side ?? "good")}
      buttons={({ submit, empty, tooLong }) => (
        <>
          {ask && <p className="mb-3 font-semibold">{ask}</p>}
          <SideButtons
            disabled={tooLong}
            onPick={(side) =>
              empty ? onFeel(side) : submit(async (text) => await onSaved(await save(text, side, undefined, typeof as === "function" ? as() : as, kept)))
            }
          />
          {/* Also while nobody answers: what he writes now is read once someone does again. */}
          <div className="mt-3">
            <Tick label={KEEP} checked={kept} onChange={setKept} />
          </div>
          {onJournal && (
            <button type="button" onClick={onJournal} className={aside}>
              Paste from my journal
            </button>
          )}
        </>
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
  const options = useFeelings(side);
  const save = async (feeling: string) => onPicked(await tap(side, feeling, as));
  return (
    <>
      <AddFeeling side={side} draftKey={`feeling:${side}`} onAdd={save}>
        {(plus) => (
          <Picks label="Feeling" options={options} onPick={save}>
            {plus}
          </Picks>
        )}
      </AddFeeling>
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
  const felt = check.side === side ? check.emotion : null;
  const options = useFeelings(side, felt);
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
      <AddFeeling key={side} side={side} draftKey={`feeling:${check.id}:${side}`} onAdd={(emotion) => change(check, { side, emotion })}>
        {(plus) => (
          <Chips label="How it felt" options={options} value={felt} onPick={(emotion) => change(check, { side, emotion })}>
            {plus}
          </Chips>
        )}
      </AddFeeling>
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

export function Ways({ order, onChoose }: { order: Choice[]; onChoose(choice: Choice): void }) {
  return (
    <div role="group" aria-label="Ways out" className="mt-6 flex flex-col gap-3">
      {order.map((choice, i) => (
        <Button key={choice} variant={i ? "quiet" : "primary"} onClick={() => onChoose(choice)}>
          {CHOICES[choice]}
        </Button>
      ))}
    </div>
  );
}

/** Not now, or nothing to do about it at all. */
export function Leave({ check, onClose, children }: { check: Check; onClose(): void; children?: React.ReactNode }) {
  const { put } = useStore();
  const open = useRecords("situations").find((s) => s.mood_check_id === check.id && s.status === "open");
  return (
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
      {children}
    </div>
  );
}

/** One question, then three ways out. The one that has worked for him comes first. */
export function WaysOut({
  check,
  onChoose,
  onDo,
  onClose,
}: {
  check: Check;
  onChoose(choice: Choice): void;
  onDo(todo: Todo): void;
  onClose(): void;
}) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const [changing, setChanging] = useState(false);
  const pattern = isPattern(check.review?.pattern) ? check.review.pattern : null;
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 text-muted">
        <span className="min-w-0 wrap-anywhere">{check.emotion ?? "Tough"}</span>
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
      <Ways order={choiceOrder(pattern, situations, checks)} onChoose={onChoose} />
      <TodoCard todos={useTodos(check)} onStart={onDo} />
      <Leave check={check} onClose={onClose} />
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
  idea = "",
  choice,
  onSaved,
}: {
  situation: Situation;
  pattern: Pattern | null;
  /** Words from the AI, already in the box. His own come first. */
  idea?: string;
  choice: "say" | "do";
  onSaved(): void;
}) {
  const { put } = useStore();
  const today = useToday();
  const [when, setWhen] = useState<When>("today");
  const play = pattern && PLAYBOOK[pattern];
  const ready = play ? (choice === "say" ? play.say : [play.action]) : [];
  const draftKey = `${choice}:${situation.id}`;
  const sounds = useHowItSounds(draftKey);
  const initialText = (situation.choice === choice && situation.words) || idea;
  if (sounds.heard)
    return (
      <Heard sounds={sounds}>
        {(answer) => (
          <>
            {answer?.calmer && (
              <Button
                onClick={() => {
                  // His own words stay below the box, one tap away.
                  writeDraft(draftKey, { text: answer.calmer!, from: initialText, older: readDraft(draftKey)?.text ?? initialText });
                  sounds.clear();
                }}
              >
                Use the calmer one
              </Button>
            )}
            <Button variant={answer?.calmer ? "quiet" : "primary"} onClick={sounds.clear}>
              Back to my words
            </Button>
          </>
        )}
      </Heard>
    );
  return (
    <>
      <Proof pattern={pattern} />
      <LongText
        draftKey={draftKey}
        initialText={initialText}
        label={choice === "say" ? "Your words" : "Your one thing"}
        suggestions={ready}
        buttons={({ submit, look, empty, tooLong }) => (
          <div className="flex flex-col items-start gap-6">
            {choice === "say" && (
              <button type="button" disabled={empty || tooLong} onClick={() => look(sounds.look)} className={`-my-2 disabled:opacity-40 ${aside}`}>
                How does it sound?
              </button>
            )}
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
    </>
  );
}

export function Planned({ situation, quiet, onClose }: { situation: Situation; quiet: boolean; onClose(): void }) {
  const { put } = useStore();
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
      <p className="whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 font-his text-lg">{situation.words}</p>
      <p className="mt-4 text-muted">
        {situation.choice === "say" ? "I'll ask you if you said it." : "I'll ask you if you did it."}
      </p>
      <div className="mt-6">
        {quiet ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <Fear
            draftKey={`fear:${situation.id}`}
            text={situation.feared}
            onDone={async (feared) => {
              if (feared !== (situation.feared ?? null)) await put("situations", { id: situation.id, feared });
              onClose();
            }}
          >
            {situation.choice === "say" && (
              <Button variant="quiet" onClick={copy}>
                Copy
              </Button>
            )}
            <span role="status">{copied === "yes" ? "Copied" : copied === "no" ? "Hold the text to copy it." : ""}</span>
          </Fear>
        )}
      </div>
    </>
  );
}

type CameTrue = NonNullable<Situation["came_true"]>;
const CAME: [CameTrue, string][] = [
  ["no", "No"],
  ["partly", "Partly"],
  ["yes", "Yes"],
];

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

/** Same situation, new behaviour. Proof for the next hard day. */
export function Win({ note, from, onClose }: { note: string; from: string; onClose(): void }) {
  const { put } = useStore();
  const { change } = useCoach();
  return (
    <>
      <p className="whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 font-his text-lg">{note}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          onClick={async () => {
            await put("wins", { note, situation_id: from, source: "suggested" });
            onClose();
          }}
        >
          Keep it as a win
        </Button>
        <Button
          variant="quiet"
          onClick={async () => {
            await change({ id: from }, { review: { pattern: null } });
            onClose();
          }}
        >
          Not this one
        </Button>
      </div>
    </>
  );
}

/** A fear is closed only with its answer. Without one, nothing would ever show his words again. */
export function Outcome({ situation, onClose }: { situation: Situation; onClose(): void }) {
  const { put, remove } = useStore();
  const { feared } = situation;
  const [came, setCame] = useState(situation.came_true ?? null);
  const badly = came === "yes" || came === "partly";
  const open = !!feared && !came;
  const close = (outcome: string | null) =>
    put("situations", {
      id: situation.id,
      outcome,
      came_true: feared ? came : null,
      status: "closed",
      closed_at: new Date().toISOString(),
    });
  return (
    <>
      {feared && (
        <div className="mb-6 flex flex-col gap-6">
          <Pair of={{ feared, outcome: null }} />
          <Chips<CameTrue> label="Did it go as you feared?" options={CAME} value={came} onPick={setCame} />
        </div>
      )}
      <LongText
        draftKey={`outcome:${situation.id}`}
        label={!feared ? "How did it go?" : badly ? "What happened, and how did I handle it?" : "What happened?"}
        buttons={({ submit, empty, tooLong }) => (
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={empty || tooLong || open}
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
              disabled={tooLong || open}
              onClick={() =>
                submit(async (note) => {
                  await close(note || null);
                  onClose();
                })
              }
            >
              Just close it
            </Button>
            {isMeeting(situation) && (
              <Button
                variant="quiet"
                onClick={async () => {
                  await remove("situations", situation.id);
                  onClose();
                }}
              >
                It didn&apos;t happen
              </Button>
            )}
          </div>
        )}
      />
    </>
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
  const { save, keepHere, falseAlarm, forget } = useCoach();
  const replies = useReplies();
  const { remove } = useStore();
  const tough = toughReply(check);
  const good = goodReply(check);
  const situations = useRecords("situations");
  const wins = useRecords("wins");
  const linked = linkedTo(opened.id, { situations, wins, activities: useRecords("activities") });
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  // No second round after an activity, and nothing to do on a day with a private entry.
  const noTodo = opened.source === "activity" || (!!now && coachingPaused(now, timeZone, checks));
  const [sure, setSure] = useState(false);
  const about = situations.filter((s) => s.mood_check_id === opened.id);
  const open = about.some((s) => s.status === "open");
  const rest = [
    about.length > 0 && (!open && about.some((s) => s.feared) ? "What you feared about it" : "What is still open about it"),
    linked.some((l) => l.table === "wins") && "The win you kept from it",
  ].filter(Boolean);
  return (
    <>
      <LongText
        ownCheck
        draftKey={`entry:${opened.id}`}
        initialText={opened.note ?? ""}
        label="Your words"
        onSubmit={async (note) => {
          // Nothing changed here, so a newer version from another device must stay.
          if (note === (opened.note ?? "")) return onClose();
          onSaved(await save(note, (check ?? opened).side ?? "tough", check ?? opened));
        }}
      />
      {(tough || good) && (
        <div className="mt-8 border-t border-soft pt-6">
          {tough && <ToughLines reply={tough} short={noTodo} />}
          {good && <GoodLines reply={good} />}
        </div>
      )}
      {check && (tough || good || check.review?.back) && (
        <AskBack check={check} ask={(tough ?? good)?.ask} onAnswered={(entry) => (tough ?? good)?.ask && replies.start(entry)} />
      )}
      {check && isPage(check) && !check.is_private && <PageDay check={check} onMoved={onClose} />}
      {check?.is_private && (
        <div className="mt-8">
          <p className="text-muted">Kept private, and never sent anywhere. No advice on a day like this.</p>
          <Button variant="quiet" className="mt-3" onClick={() => falseAlarm(check.id)}>
            This is not about danger
          </Button>
        </div>
      )}
      {check && !check.is_private && check.note && (
        <div className="mt-6">
          <Tick label={KEEP} checked={!!check.review?.kept} onChange={(on) => keepHere(check.id, on)} />
        </div>
      )}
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
            await forget(opened.id);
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
