"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { type Choice, isPattern, PLAYBOOK, type Side } from "@/lib/coach/playbook";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { type Saved, useCoach } from "./use-coach";
import { About, Entry, Feel, Help, LetGo, Outcome, Paused, Plan, Planned, Step, WaysOut, Win, Write } from "./views";
import type { Start } from "./write-provider";

type Check = RecordOf<"mood_checks">;
type View =
  | { at: "write" }
  | { at: "feel"; side: Side }
  | { at: "step"; id: string; then: "ways" | "close" }
  | { at: "about"; id: string; maybe: Saved["maybe"] }
  | { at: "ways"; id: string }
  | { at: "plan"; id: string; choice: "say" | "do" }
  | { at: "planned"; id: string }
  | { at: "let_go" }
  | { at: "win"; id: string }
  | { at: "help" }
  | { at: "paused" }
  | { at: "entry"; id: string; opened: Check }
  | { at: "outcome"; id: string };

const first = (start: Start, checks: Check[], situations: RecordOf<"situations">[]): View | null => {
  if (start.kind === "write") return { at: "write" };
  if (start.kind === "feel") return { at: "feel", side: start.side };
  if (start.kind === "entry") {
    const opened = checks.find((c) => c.id === start.id);
    return opened ? { at: "entry", id: start.id, opened } : null;
  }
  if (start.kind === "outcome") return { at: "outcome", id: start.id };
  return { at: "ways", id: situations.find((s) => s.id === start.id)?.mood_check_id ?? "" };
};

export function WriteDialog({ start, onClose }: { start: Start | null; onClose(): void }) {
  const situations = useRecords("situations");
  const checks = useRecords("mood_checks");
  const { put } = useStore();
  const { timeZone } = useSettings();
  const { change, keepOpen } = useCoach();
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

  function saved({ id, what, pattern, maybe, strong }: Saved) {
    if (what === "good") return onClose();
    if (what === "help" || what === "paused") return setView({ at: what });
    if (what === "win") return setView({ at: "win", id });
    if (!pattern) return setView({ at: "about", id, maybe });
    // Shaken? Steady the body first.
    setView(strong ? { at: "step", id, then: "ways" } : { at: "ways", id });
  }

  async function choose(choice: Choice, entry: Check) {
    const { id } = await keepOpen(entry.id, entry.note);
    if (choice !== "let_go") return setView({ at: "plan", id: entry.id, choice });
    await put("situations", { id, choice, due_on: localDate(new Date(), timeZone) });
    setView({ at: "let_go" });
  }

  const content = (): { title: string; body: React.ReactNode } | null | undefined => {
    switch (view.at) {
      case "write":
        return {
          title: "What's on your mind?",
          body: <Write onSaved={saved} onFeel={(side) => setView({ at: "feel", side })} />,
        };
      case "feel":
        return {
          title: view.side === "good" ? "Good how?" : "Tough how?",
          body: (
            <Feel
              side={view.side}
              onWrite={() => setView({ at: "write" })}
              onPicked={({ id }) => (view.side === "good" ? onClose() : setView({ at: "step", id, then: "close" }))}
            />
          ),
        };
      case "let_go":
        return { title: "Let it go", body: <LetGo onClose={onClose} /> };
      case "help":
        return { title: "You don't have to handle this alone.", body: <Help onClose={onClose} /> };
      case "paused":
        return { title: "Saved.", body: <Paused /> };
      case "entry":
        return {
          title: "Your entry",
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
            title: situation.choice === "do" ? "You did it." : "You said it.",
            body: <Outcome situation={situation} onClose={onClose} />,
          }
        );
    }
    // Everything below is about one entry. It can be deleted on another device at any moment.
    if (!check) return null;
    const { id } = check;
    const heard = pattern ? PLAYBOOK[pattern].heard : "That was tough.";
    switch (view.at) {
      case "step":
        return {
          title: "Try this for 30 seconds",
          body: <Step check={check} onDone={() => (view.then === "close" ? onClose() : setView({ at: "ways", id }))} />,
        };
      case "ways":
        return { title: heard, body: <WaysOut check={check} onChoose={(c) => choose(c, check)} onClose={onClose} /> };
      case "plan":
        return (
          situation && {
            title: view.choice === "say" ? "Say it" : "Do one thing",
            body: (
              <Plan
                key={view.choice}
                situation={situation}
                pattern={pattern}
                choice={view.choice}
                onSaved={() => setView({ at: "planned", id })}
              />
            ),
          }
        );
      case "planned":
        return situation ? { title: "Saved.", body: <Planned situation={situation} onClose={onClose} /> } : null;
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
                if (picked) await change(check, { review: { pattern: picked } });
                setView({ at: "ways", id });
              }}
            />
          ),
        };
    }
  };
  const now = start ? content() : null;
  return (
    <Dialog page open={!!now} onClose={onClose} title={now?.title ?? ""}>
      {now && <div key={view.at}>{now.body}</div>}
    </Dialog>
  );
}
