"use client";

import { Button } from "@/components/ui/button";
import { useAi } from "@/features/coach/coach-provider";
import { useTalk } from "@/features/talk/talk-provider";
import { aside } from "@/features/write/views";
import { linesOf, newOnes, PART_KEYS } from "@/lib/coach/facts";
import { talkNow } from "@/lib/coach/talk";
import { useRecords } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { Personality } from "./personality";
import { Section } from "./section";

/** Who he is, in three sentences, and the way to the rest. Before that, the way to the first talk. */
export function MyProfile({ today }: { today: LocalDate }) {
  const facts = useRecords("facts");
  const talk = talkNow(useRecords("talk"), useRecords("app_settings")[0]);
  const { paused } = useAi();
  const { talk: goOn, profile } = useTalk();
  const lines = linesOf(facts);
  const some = PART_KEYS.some((part) => lines[part].now.length + lines[part].before.length > 0);
  const fresh = newOnes(facts).length;
  const word = talk.begun ? "Go on" : "Start";
  if (!some)
    return (
      <Section title="My profile">
        <p className="mt-2 text-muted">
          {talk.over
            ? "Written from all you told me. You check every line."
            : "About ten questions first. Then I write down what I understood, and you check every line."}
        </p>
        {!paused && (
          <Button className="mt-5" onClick={() => (talk.over ? profile({ write: true }) : goOn())}>
            {talk.over ? "Write my profile" : word}
          </Button>
        )}
        <Personality today={today} asks={talk.over} />
      </Section>
    );
  return (
    <Section title="My profile">
      {lines.short.now.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {lines.short.now.map(({ id, line }) => (
            <li key={id} className="break-words">
              {line}
            </li>
          ))}
        </ul>
      )}
      {fresh > 0 && <p className="mt-3 text-muted">{`${fresh} new ${fresh === 1 ? "line" : "lines"} to look at`}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <Button variant="quiet" onClick={() => profile()}>
          Open
        </Button>
        {!talk.over && !paused && (
          <button type="button" onClick={goOn} className={aside}>
            {`${word} with the questions`}
          </button>
        )}
      </div>
      <Personality today={today} asks />
    </Section>
  );
}
