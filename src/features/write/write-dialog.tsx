"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { useReplies } from "@/features/coach/replies";
import { Paused, TalkToSomeone } from "@/features/help/help-provider";
import { ACTIVITIES, isWritten, type Todo } from "@/lib/coach/activities";
import { type Choice, isPattern, PLAYBOOK, type Side } from "@/lib/coach/playbook";
import { isPage, pageDay } from "@/lib/coach/journal";
import { timesToday, toughReply } from "@/lib/coach/replies";
import { coachingPaused } from "@/lib/coach/safety";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import type { RecordOf } from "@/lib/records";
import { isMeeting } from "@/lib/situations";
import { useNow } from "@/lib/use-now";
import { DoPage } from "./do-page";
import { Already, Filed, JournalPage } from "./journal-page";
import { Again, Moment, ReplyPage } from "./reply";
import { type Saved, useCoach } from "./use-coach";
import { About, Entry, Feel, LetGo, Outcome, Plan, Planned, Step, WaysOut, Win, Write } from "./views";
import type { Start } from "./write-provider";

type Check = RecordOf<"mood_checks">;
type View =
  | { at: "write" }
  | { at: "journal" }
  /** A page about a day that is over, or one he had pasted before. */
  | { at: "filed" | "already"; id: string }
  | { at: "feel"; side: Side }
  /** `next` is what comes after the 30 seconds. Nothing, after a tap without words. */
  | { at: "step"; id: string; next: View | null }
  /** The AI's reply, or a few seconds of waiting for it. */
  | { at: "reply"; id: string; maybe: Saved["maybe"]; until: number }
  | { at: "again"; id: string; times: number }
  | { at: "about"; id: string; maybe: Saved["maybe"] }
  | { at: "ways"; id: string }
  | { at: "plan"; id: string; choice: "say" | "do" }
  | { at: "planned"; id: string }
  | { at: "let_go" }
  | { at: "do"; todo: Todo; entry: string | null }
  | { at: "win"; id: string }
  | { at: "paused" }
  | { at: "entry"; id: string; opened: Check }
  | { at: "outcome"; id: string };

/** Advice. None of it on a day with a private entry. */
const ADVICE: View["at"][] = ["step", "reply", "again", "about", "ways", "plan", "win", "do"];
/** Where he may need a person more than a playbook. */
const HARD: View["at"][] = ["step", "reply", "again", "about", "ways"];
/** How long he waits for a reply, from the moment his words are saved. */
const WAIT_MS = 12_000;

const first = (start: Start, checks: Check[], situations: RecordOf<"situations">[]): View | null => {
  if (start.kind === "write") return { at: "write" };
  if (start.kind === "feel") return { at: "feel", side: start.side };
  if (start.kind === "entry") {
    const opened = checks.find((c) => c.id === start.id);
    return opened ? { at: "entry", id: start.id, opened } : null;
  }
  if (start.kind === "outcome") return { at: "outcome", id: start.id };
  if (start.kind === "do") return { at: "do", todo: start.todo, entry: start.entry };
  const open = situations.find((s) => s.id === start.id);
  if (open && isMeeting(open)) return { at: "outcome", id: open.id };
  const id = open?.mood_check_id ?? "";
  return toughReply(checks.find((c) => c.id === id)) ? { at: "reply", id, maybe: [], until: 0 } : { at: "ways", id };
};

export function WriteDialog({ start, onClose }: { start: Start | null; onClose(): void }) {
  const situations = useRecords("situations");
  const checks = useRecords("mood_checks");
  const { all, put } = useStore();
  const { timeZone } = useSettings();
  const { change, keepOpen } = useCoach();
  const replies = useReplies();
  const help = useHelp();
  const now = useNow();
  const paused = !!now && coachingPaused(now, timeZone, checks);
  const [opened, setOpened] = useState<Start | null>(null);
  const [view, setView] = useState<View>({ at: "write" });
  if (start !== opened) {
    setOpened(start);
    if (start) setView(first(start, checks, situations) ?? { at: "write" });
  }

  const check = "id" in view ? checks.find((c) => c.id === view.id) : undefined;
  const situation =
    view.at === "outcome"
      ? situations.find((s) => s.id === view.id)
      : "id" in view
        ? situations.findLast((s) => s.mood_check_id === view.id && s.status === "open")
        : undefined;
  const pattern = isPattern(check?.review?.pattern) ? check.review.pattern : null;

  /** The AI's page if it is here or may come in time, else the app's own. */
  function reply(id: string, maybe: Saved["maybe"], until: number): View {
    const now = all("mood_checks").find((c) => c.id === id);
    if (toughReply(now) || replies.waiting(id)) return { at: "reply", id, maybe, until };
    return own(id, maybe);
  }
  /** The app's own page. It asks what the entry is about only when nobody knows. */
  function own(id: string, maybe: Saved["maybe"]): View {
    const about = all("mood_checks").find((c) => c.id === id)?.review;
    return about?.pattern || about?.told ? { at: "ways", id } : { at: "about", id, maybe };
  }

  function saved({ id, record, what, pattern, maybe, strong }: Saved) {
    const times = what === "tough" ? timesToday(all("mood_checks"), record) : 0;
    const comes = replies.start(record, { dangerOnly: times >= 3 });
    if (what === "good" || what === "kept") return onClose();
    if (what === "help") return help.show();
    if (what === "paused") return setView({ at: "paused" });
    if (what === "filed") return setView({ at: "filed", id });
    if (what === "win") return setView({ at: "win", id });
    const next: View =
      times >= 3
        ? { at: "again", id, times }
        : comes
          ? { at: "reply", id, maybe, until: Date.now() + WAIT_MS }
          : pattern
            ? { at: "ways", id }
            : { at: "about", id, maybe };
    // Shaken? Steady the body first.
    setView(strong && next.at !== "about" ? { at: "step", id, next } : next);
  }

  async function choose(choice: Choice, entry: Check) {
    const { id } = await keepOpen(entry.id, entry.note);
    if (choice !== "let_go") return setView({ at: "plan", id: entry.id, choice });
    await put("situations", { id, choice, due_on: localDate(new Date(), timeZone) });
    setView({ at: "let_go" });
  }

  const content = (): { title: string; body: React.ReactNode } | null | undefined => {
    // Words he has begun stay in front of him. The day can turn private on the other device meanwhile.
    const writing = view.at === "do" && isWritten(view.todo.activity);
    if (paused && !writing && (ADVICE.includes(view.at) || (view.at === "outcome" && situation?.feared))) {
      const fresh = start?.kind === "write" || start?.kind === "feel";
      return { title: fresh ? "Saved." : "This can wait.", body: <Paused /> };
    }
    switch (view.at) {
      case "write":
        return {
          title: "What's on your mind?",
          body: <Write onSaved={saved} onFeel={(side) => setView({ at: "feel", side })} onJournal={() => setView({ at: "journal" })} />,
        };
      case "journal":
        return { title: "From my journal", body: <JournalPage onSaved={saved} onAlready={({ id }) => setView({ at: "already", id })} /> };
      case "feel":
        return {
          title: view.side === "good" ? "Good how?" : "Tough how?",
          body: (
            <Feel
              side={view.side}
              onWrite={() => setView({ at: "write" })}
              onPicked={({ id }) => (view.side === "good" ? onClose() : setView({ at: "step", id, next: null }))}
            />
          ),
        };
      case "let_go":
        return { title: "Let it go", body: <LetGo onClose={onClose} /> };
      case "do": {
        const { todo, entry } = view;
        return { title: ACTIVITIES[todo.activity].name, body: <DoPage todo={todo} entry={entry} onSaved={saved} onClose={onClose} /> };
      }
      case "paused":
        return { title: "Saved.", body: <Paused /> };
      case "entry":
        return {
          title: isPage(view.opened) ? "From my journal" : "Your entry",
          body: (
            <Entry
              opened={view.opened}
              check={check}
              onSaved={saved}
              onWays={() => setView({ at: "ways", id: view.id })}
              onClose={onClose}
            />
          ),
        };
      case "outcome":
        return (
          situation && {
            title: isMeeting(situation) ? "How did the meeting go?" : situation.choice === "do" ? "You did it." : "You said it.",
            body: <Outcome situation={situation} onClose={onClose} />,
          }
        );
    }
    // Everything below is about one entry. It can be deleted on another device at any moment.
    if (!check) return null;
    const { id } = check;
    const onDo = (todo: Todo) => setView({ at: "do", todo, entry: id });
    const onAnother = () => setView({ at: "journal" });
    const heard = pattern ? PLAYBOOK[pattern].heard : "That was tough.";
    switch (view.at) {
      case "filed":
        return { title: `Saved to ${pageDay(check.local_date, localDate(now ?? new Date(), timeZone))}.`, body: <Filed entry={check} onAnother={onAnother} onClose={onClose} /> };
      case "already":
        return {
          title: "This page is here already.",
          body: <Already entry={check} onOpen={() => setView({ at: "entry", id, opened: check })} onAnother={onAnother} />,
        };
      case "step":
        return {
          title: "Try this for 30 seconds",
          body: (
            <Step
              check={check}
              onDone={() => {
                const { next } = view;
                if (!next) onClose();
                else setView(next.at === "reply" ? reply(id, next.maybe, next.until) : next);
              }}
            />
          ),
        };
      case "reply": {
        const here = toughReply(check);
        const again = !!here?.ask && !!check.review?.back && replies.waiting(id) && view.until > 0;
        // The first reply is still there when he doesn't wait for the second.
        const giveUp = () => setView(here ? { ...view, until: 0 } : own(id, view.maybe));
        if (!here || again)
          return {
            title: "One moment",
            body: (
              <Moment waiting={replies.waiting(id)} until={view.until} onGiveUp={giveUp}>
                {again ? "Saved. Reading it once more, with your answer." : undefined}
              </Moment>
            ),
          };
        return {
          title: check.emotion ?? here.feeling,
          body: (
            <ReplyPage
              check={check}
              reply={here}
              onChoose={(c) => choose(c, check)}
              onDo={onDo}
              onAnswered={(entry) => here.ask && replies.start(entry) && setView({ ...view, until: Date.now() + WAIT_MS })}
              onMissed={() => setView(own(id, view.maybe))}
              onClose={onClose}
            />
          ),
        };
      }
      case "again":
        return {
          title: heard,
          body: <Again check={check} times={view.times} onChoose={(c) => choose(c, check)} onDo={onDo} onClose={onClose} />,
        };
      case "ways":
        return { title: heard, body: <WaysOut check={check} onChoose={(c) => choose(c, check)} onDo={onDo} onClose={onClose} /> };
      case "plan":
        return (
          situation && {
            title: view.choice === "say" ? "Say it" : "Do one thing",
            body: (
              <Plan
                key={view.choice}
                situation={situation}
                pattern={pattern}
                idea={toughReply(check)?.way === view.choice ? toughReply(check)!.words : undefined}
                choice={view.choice}
                onSaved={() => setView({ at: "planned", id })}
              />
            ),
          }
        );
      case "planned":
        return situation ? { title: "Saved.", body: <Planned situation={situation} quiet={paused} onClose={onClose} /> } : null;
      case "win":
        return {
          title: "Same situation, new behaviour.",
          body: <Win note={check.note ?? ""} from={id} onClose={onClose} />,
        };
      case "about":
        return {
          title: "What was it about?",
          body: (
            <About
              maybe={view.maybe}
              onPick={async (picked) => {
                await change(check, { review: { pattern: picked } });
                setView({ at: "ways", id });
              }}
            />
          ),
        };
    }
  };
  const shown = start ? content() : null;
  return (
    // With a fear to answer, the question comes before the box.
    <Dialog page open={!!shown} onClose={onClose} title={shown?.title ?? ""} reading={view.at === "outcome" && !!situation?.feared}>
      {shown && <div key={view.at}>{shown.body}</div>}
      {shown && !paused && HARD.includes(view.at) && <TalkToSomeone className="mt-6" />}
    </Dialog>
  );
}
