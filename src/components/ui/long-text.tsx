"use client";

import { useEffect, useId, useRef, useState } from "react";
import { clearDraft, readDraft, writeDraft } from "@/lib/store/drafts";
import { Button } from "./button";

const TYPE =
  "col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words px-5 py-4 text-[17px] leading-[1.5]";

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
  /** The saved text. Shown unless there is unsaved text that started from it. */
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
  const [draft] = useState(() => readDraft(draftKey));
  const continues = draft?.from === initialText;
  const initial = (continues && draft.text) || initialText;
  const before = continues
    ? draft.older
    : draft?.text === initialText
      ? draft.older
      : draft?.text || draft?.older;
  const [older, setOlder] = useState(before);
  const [text, setText] = useState(initial);
  /** What the box held when we last read or saved it. */
  const known = useRef(initial);
  const [failed, setFailed] = useState(false);
  const over = [...text].length - max;

  useEffect(() => {
    // Only words we have not saved yet: another tab may have changed or cleared the draft since.
    const keep = () => {
      const now = box.current?.value;
      if (now === undefined || now === known.current) return;
      known.current = now;
      writeDraft(draftKey, { text: now, from: initialText, older });
    };
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, [draftKey, initialText, older]);

  function changed(value: string, stillOlder: string | undefined) {
    known.current = value;
    writeDraft(draftKey, { text: value, from: initialText, older: stillOlder });
    setText(value);
  }

  function takeOlder() {
    box.current!.value = older!;
    changed(older!, undefined);
    setOlder(undefined);
    box.current!.focus();
  }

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
        known.current = "";
        setText("");
        setOlder(undefined);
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
          onInput={(event) => changed(event.currentTarget.value, older)}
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
      {older && (
        <div className="mt-6 border-t border-soft pt-5">
          <p className="font-semibold">Unsaved from before</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-muted">{older}</p>
          <Button variant="quiet" className="mt-3" onClick={takeOlder}>
            Use this instead
          </Button>
        </div>
      )}
    </div>
  );
}
