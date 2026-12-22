"use client";

import { useEffect, useId, useRef, useState } from "react";
import { clearDraft, readDraft, writeDraft } from "@/lib/store/drafts";
import { Button } from "./button";

const TYPE = "col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words px-5 py-4 text-[17px] leading-[1.5]";

/**
 * A text box for dictation. The textarea is uncontrolled and has no maxLength:
 * React never rewrites it while text arrives, and the browser never cuts it.
 * Render it in the browser only, since it starts from the saved draft.
 */
export function LongText({
  draftKey,
  initialText = "",
  label,
  hint,
  max = 1500,
  onSubmit,
  submitLabel,
}: {
  draftKey: string;
  /** Shown when there is no draft. */
  initialText?: string;
  label: string;
  hint?: string;
  max?: number;
  onSubmit(text: string): Promise<void>;
  submitLabel: string;
}) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);
  const [initial] = useState(() => readDraft(draftKey) || initialText);
  const [text, setText] = useState(initial);
  const [failed, setFailed] = useState(false);
  const over = [...text].length - max;

  useEffect(() => {
    const keep = () => box.current && writeDraft(draftKey, box.current.value);
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, [draftKey]);

  async function submit() {
    if (saving.current) return;
    saving.current = true;
    setFailed(false);
    const sent = box.current!.value;
    try {
      await onSubmit(sent.trim());
      // Words added while saving stay in the box.
      if (box.current?.value === sent) {
        box.current.value = "";
        setText("");
      }
      if (!box.current?.value) clearDraft(draftKey);
    } catch {
      setFailed(true);
    } finally {
      saving.current = false;
    }
  }

  return (
    <div data-writing>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[15px] text-muted">
          {hint}
        </p>
      )}
      <div className="mt-3 grid min-h-[calc(5lh+2rem)] rounded-[20px] bg-soft text-[17px] leading-[1.5] lg:min-h-[calc(7lh+2rem)]">
        {/* A hidden copy of the text sets the height, so the box grows without scripts or jumps. */}
        <div aria-hidden="true" className={`${TYPE} invisible`}>
          {`${text}\n`}
        </div>
        <textarea
          ref={box}
          id={id}
          defaultValue={initial}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onInput={(event) => {
            writeDraft(draftKey, event.currentTarget.value);
            setText(event.currentTarget.value);
          }}
          className={`${TYPE} resize-none overflow-hidden rounded-[20px] bg-transparent`}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button onClick={submit} disabled={!text.trim() || over > 0}>
          {submitLabel}
        </Button>
        {over > 0 && <p role="status">{`${over} characters over`}</p>}
        {failed && <p role="alert">Couldn&apos;t save. Your text is still here.</p>}
      </div>
    </div>
  );
}
