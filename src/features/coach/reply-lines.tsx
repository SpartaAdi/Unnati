import type { GoodReply, ToughReply } from "@/lib/coach/asks";
import { STEPS } from "@/lib/coach/playbook";

const Line = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[6.5rem_1fr] gap-x-4">
    <dt className="pt-0.5 text-[15px] text-muted">{name}</dt>
    <dd className="min-w-0 break-words">{children}</dd>
  </div>
);

/** What Gemini made of a hard moment: the fact and the story apart, then something to do. */
export function ToughLines({ reply }: { reply: ToughReply }) {
  const { under, fact, story, now, way, words } = reply;
  return (
    <dl className="flex flex-col gap-4 text-[17px] leading-snug">
      <Line name="Under it">{under}</Line>
      <Line name="What happened">{fact}</Line>
      <Line name="The story">{story}</Line>
      <Line name="Now">{`${STEPS[now].name}. ${STEPS[now].how}`}</Line>
      {way !== "let_go" && <Line name={way === "say" ? "You could say" : "You could do"}>{words}</Line>}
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
