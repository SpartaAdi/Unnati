"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import type { Pattern } from "@/lib/coach/playbook";
import { proofFor, proofLine, proofs } from "@/lib/coach/proof";
import { useRecords } from "@/lib/data-provider";
import { dateLabel } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

export const useProofs = () => proofs(useRecords("situations"), useRecords("mood_checks"));

/** What he feared, and what happened. */
export function Pair({ of: { feared, outcome }, short }: { of: RecordOf<"situations">; short?: boolean }) {
  const text = `whitespace-pre-wrap break-words ${short ? "line-clamp-3" : ""}`;
  return (
    <dl className="flex flex-col gap-2">
      <div>
        <dt className="text-[15px] text-muted">I feared</dt>
        <dd className={text}>{feared}</dd>
      </div>
      {outcome?.trim() && (
        <div>
          <dt className="text-[15px] text-muted">What happened</dt>
          <dd className={`font-semibold ${text}`}>{outcome}</dd>
        </div>
      )}
    </dl>
  );
}

/** His own proof, for the moment he hesitates again. Nothing until he has answered a first time. */
export function Proof({ pattern }: { pattern?: Pattern | null }) {
  const titleId = useId();
  const checks = useRecords("mood_checks");
  const all = useProofs();
  if (!all.length) return null;
  const one = proofFor(all, checks, pattern);
  return (
    <section aria-labelledby={titleId} className="mb-6 border-b border-soft pb-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id={titleId} className="font-semibold">
          From before
        </h3>
        {one && <p className="text-[15px] text-muted">{dateLabel(one.local_date)}</p>}
      </div>
      {one && <Pair of={one} short />}
      <p className={`text-muted ${one ? "mt-3" : ""}`}>{proofLine(all)}</p>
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
      max={500}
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
