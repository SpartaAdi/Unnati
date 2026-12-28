import { Line } from "@/components/ui/line";
import { isActivity, lineOf, withMinutes } from "@/lib/coach/activities";
import type { GoodReply, ToughReply } from "@/lib/coach/asks";
import { STEPS } from "@/lib/coach/playbook";

/** What the AI made of a hard moment: the fact and the story apart, then something to do. `short`: that has its own place. */
export function ToughLines({ reply, short }: { reply: ToughReply; short?: boolean }) {
  const { under, fact, story, habit, now, way, words, activity, todo = null } = reply;
  return (
    <dl className="flex flex-col gap-4 text-[17px] leading-snug">
      <Line name="Under it">{under}</Line>
      <Line name="What happened">{fact}</Line>
      <Line name="The story">{story}</Line>
      {habit && <Line name="Seen before">{habit}</Line>}
      <Line name="Now">{`${STEPS[now].name}. ${STEPS[now].how}`}</Line>
      {way !== "let_go" && <Line name={way === "say" ? "You could say" : "You could do"}>{words}</Line>}
      {!short && isActivity(activity) && (
        <Line name="To feel better">{`${withMinutes(activity)}. ${lineOf({ activity, todo })}`}</Line>
      )}
    </dl>
  );
}

export function GoodLines({ reply }: { reply: GoodReply }) {
  return (
    <dl className="text-[17px] leading-snug">
      <Line name="What worked">{reply.worked}</Line>
    </dl>
  );
}
