"use client";

import { useContext, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { soundsUnsafe } from "@/lib/coach/safety";
import { HelpContext } from "@/lib/help-context";
import { clearDraft, readDraft, writeDraft } from "@/lib/store/drafts";
import { Button } from "./button";

const TYPE =
  "col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words px-5 py-4 font-his text-[17px] leading-[1.5]";

/** Characters. He tells it by voice, for minutes. What stands on a card each day has its own, smaller limit. */
export const ROOM_TO_WRITE = 15_000;
/** What he tells about himself: his whole life in one text. The server takes no longer one. */
export const ROOM_ABOUT_HIM = 40_000;
/** More than anyone types between two key presses. */
const IN_ONE_GO = 200;

interface Box {
  /** Saves with what this button means, and clears the box once it is safe. */
  submit(save: (text: string) => Promise<void> | void): void;
  /** Does something with the words and leaves them in the box. Unsafe ones go to help here too. */
  look(take: (text: string) => void): void;
  empty: boolean;
  tooLong: boolean;
}

/** For a page with several boxes and one button. */
export interface BoxHandle {
  /** Saves what is in it, also nothing. False if it could not, or if it is too long: then it says so itself. */
  submit(save: (text: string) => Promise<void> | void): Promise<boolean>;
}

/**
 * A text box for dictation. The textarea is uncontrolled and has no maxLength:
 * React never rewrites it while text arrives, and the browser never cuts it.
 * Render it in the browser only, since it starts from the saved draft.
 * Words that sound unsafe go to human help instead of where the box would have saved them.
 */
export function LongText({
  ref,
  draftKey,
  initialText = "",
  label,
  hint,
  max = ROOM_TO_WRITE,
  suggestions = [],
  onSubmit,
  submitLabel = "Save",
  buttons,
  onReturn,
  ownCheck,
  short,
}: {
  ref?: React.Ref<BoxHandle>;
  draftKey: string;
  /** The saved text. Shown unless there is unsaved text that started from it. */
  initialText?: string;
  label: string;
  hint?: string;
  max?: number;
  /** Ready sentences. A tap puts one in the box. */
  suggestions?: readonly string[];
  onSubmit?(text: string): Promise<void>;
  submitLabel?: string;
  /** Instead of the one button. */
  buttons?(box: Box): React.ReactNode;
  /** Command-Return, instead of pressing the one button. */
  onReturn?(text: string): void;
  /** Its own save looks for unsafe words. Only for entries and the first talk. */
  ownCheck?: boolean;
  /** For a word or two: a small box, where Return alone saves. */
  short?: boolean;
}) {
  const help = useContext(HelpContext);
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const dictated = useRef(false);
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

  // The box has grown by now. Else he would have to look for the end of a long dictation, and for the buttons.
  useEffect(() => {
    if (dictated.current) below.current?.scrollIntoView({ block: "nearest" });
    dictated.current = false;
  }, [text]);

  function changed(value: string, stillOlder: string | undefined) {
    known.current = value;
    writeDraft(draftKey, { text: value, from: initialText, older: stillOlder });
    setText(value);
  }

  function fill(value: string, stillOlder?: string) {
    box.current!.value = value;
    changed(value, stillOlder);
    setOlder(stillOlder);
  }

  function takeOlder() {
    fill(older!);
    box.current!.focus();
  }

  function takeSuggestion(sentence: string) {
    const now = box.current!.value.trim();
    // His own words are never lost to a tap, nor to a second one.
    const own = now && now !== initialText && !suggestions.includes(now) ? now : "";
    fill(sentence, [...new Set([older, own])].filter(Boolean).join("\n\n") || undefined);
  }

  async function submit(save: (text: string) => Promise<void> | void): Promise<boolean> {
    if (saving.current) return false;
    saving.current = true;
    setFailed(false);
    const sent = box.current!.value;
    try {
      const words = sent.trim();
      await (help && !ownCheck && soundsUnsafe(words) ? help.keep(words) : save(words));
      // Words added while saving stay in the box.
      if (box.current?.value === sent) {
        box.current.value = "";
        known.current = "";
        setText("");
        setOlder(undefined);
      }
      if (!box.current?.value) clearDraft(draftKey);
      return true;
    } catch {
      setFailed(true);
      // Help never waits for the words to be saved.
      if (soundsUnsafe(sent)) help?.show();
      return false;
    } finally {
      saving.current = false;
    }
  }

  function look(take: (text: string) => void) {
    const words = box.current!.value.trim();
    if (help && soundsUnsafe(words)) void submit(() => {});
    else take(words);
  }

  const empty = !text.trim();
  const tooLong = over > 0;
  useImperativeHandle(ref, () => ({
    async submit(save) {
      if (tooLong) box.current?.focus();
      return !tooLong && submit(save);
    },
  }));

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
      {suggestions.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {suggestions.map((sentence) => (
            <li key={sentence}>
              <button
                type="button"
                onClick={() => takeSuggestion(sentence)}
                className="min-h-12 w-full rounded-[20px] border border-ink/15 px-5 py-3 text-left leading-snug transition-transform active:scale-[0.99]"
              >
                {sentence}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        className={`mt-3 grid rounded-[20px] bg-soft text-[17px] leading-[1.5] ${short ? "" : "min-h-[calc(5lh+2rem)] lg:min-h-[calc(7lh+2rem)]"}`}
      >
        {/* A hidden copy of the text sets the height, so the box grows without scripts or jumps. */}
        <div aria-hidden="true" className={`${TYPE} invisible`}>
          {`${text}\n`}
        </div>
        <textarea
          ref={box}
          id={id}
          defaultValue={initial}
          rows={short ? 1 : undefined}
          enterKeyHint={short ? "done" : undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onInput={({ currentTarget: { value, selectionEnd } }) => {
            // In one go, and at the end. While he types, the browser itself follows him.
            dictated.current = value.length - known.current.length > IN_ONE_GO && selectionEnd === value.length;
            changed(value, older);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(short || event.metaKey || event.ctrlKey) || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (onReturn) onReturn(event.currentTarget.value);
            else if (onSubmit && !empty && !tooLong) void submit(onSubmit);
          }}
          className={`${TYPE} resize-none overflow-hidden rounded-[20px] bg-transparent`}
        />
      </div>
      {/* The margin is for the bar at the bottom, where the box stands on a page. */}
      <div ref={below} className="mt-4 scroll-mb-28 lg:scroll-mb-8">
        {buttons
          ? // eslint-disable-next-line react-hooks/refs -- they read the box when a button is pressed, not here
            buttons({ submit, look, empty, tooLong })
          : onSubmit && (
              <Button onClick={() => submit(onSubmit)} disabled={empty || tooLong}>
                {submitLabel}
              </Button>
            )}
        {tooLong && <p role="status" className="mt-2">{`${over.toLocaleString("en")} characters over`}</p>}
        {failed && (
          <p role="alert" className="mt-2">
            Couldn&apos;t save. Your text is still here.
          </p>
        )}
      </div>
      {older && (
        <div className="mt-6 border-t border-soft pt-5">
          <p className="font-semibold">Unsaved from before</p>
          <p className="mt-1 whitespace-pre-wrap break-words font-his text-muted">{older}</p>
          <Button variant="quiet" className="mt-3" onClick={takeOlder}>
            Use this instead
          </Button>
        </div>
      )}
    </div>
  );
}
