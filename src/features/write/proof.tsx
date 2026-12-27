"use client";

import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import type { Pattern } from "@/lib/coach/playbook";
import { proofFor, proofLine, proofs } from "@/lib/coach/proof";
import { useRecords } from "@/lib/data-provider";
import type { RecordOf } from "@/lib/records";

export const useProofs = () => proofs(useRecords("situations"), useRecords("mood_checks"));

/** What he feared, and what happened. */
export function Pair({ of: { feared, outcome } }: { of: Pick<RecordOf<"situations">, "feared" | "outcome"> }) {
  const lines = [["I feared", feared], ["What happened", outcome]].filter(([, text]) => text?.trim());
  return (
    <dl className="flex flex-col gap-3">
      {lines.map(([name, text]) => (
        <div key={name}>
          <dt className="text-[15px] text-muted">{name}</dt>
          <dd className="whitespace-pre-wrap break-words font-his">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * His own proof, for the moment he hesitates again. Nothing until he has answered a first time.
 * Small, because the text box below it has to stay above the keyboard.
 */
export function Proof({ pattern }: { pattern?: Pattern | null }) {
  const checks = useRecords("mood_checks");
  const all = useProofs();
  if (!all.length) return null;
  const one = proofFor(all, checks, pattern);
  return (
    <section aria-label="From before" className="mb-5 border-b border-soft pb-5 leading-snug">
      {one && (
        <>
          <p className="line-clamp-2 break-words text-muted">
            {"I feared: "}
            <span className="font-his">{one.feared}</span>
          </p>
          <p className="mt-1 line-clamp-3 break-words font-his font-semibold">{one.outcome}</p>
        </>
      )}
      <p className={`text-[15px] text-muted ${one ? "mt-2" : ""}`}>{proofLine(all)}</p>
    </section>
  );
}

/** Asked before he says or does it. Done without words skips it. */
export function Fear({
  draftKey,
  text = "",
  hint = "You can skip this.",
  onDone,
  children,
}: {
  draftKey: string;
  text?: string | null;
  hint?: string;
  /** Null when he left it empty. */
  onDone(feared: string | null): Promise<unknown> | void;
  children?: React.ReactNode;
}) {
  return (
    <LongText
      draftKey={draftKey}
      initialText={text ?? ""}
      label="What do I think will go wrong?"
      hint={hint}
      buttons={({ submit, tooLong }) => (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={tooLong} onClick={() => submit(async (words) => void (await onDone(words || null)))}>
            Done
          </Button>
          {children}
        </div>
      )}
    />
  );
}
