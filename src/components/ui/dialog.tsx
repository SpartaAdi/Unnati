"use client";

import { useContext, useEffect, useId, useRef } from "react";
import { Icon } from "@/components/shell/icons";
import { HelpContext } from "@/lib/help-context";

const CARD =
  "mx-auto mt-[max(env(safe-area-inset-top),12px)] max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-xl rounded-[20px] p-6";
/** The whole screen on iPhone. The text box stays near the top, so the keyboard never covers it. */
const PAGE =
  "m-0 h-dvh max-h-none w-full max-w-none px-6 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+24px)] max-lg:open:animate-[page-in_260ms_cubic-bezier(0.22,1,0.36,1)] lg:mx-auto lg:h-fit lg:max-h-[calc(100dvh-24px)] lg:rounded-[20px]";

export function Dialog({
  open,
  onClose,
  title,
  page,
  stays,
  reading,
  children,
}: {
  open: boolean;
  onClose(): void;
  title: string;
  /** For writing: fills the screen on iPhone. */
  page?: boolean;
  /** For the help page: every other dialog closes when it opens. */
  stays?: boolean;
  /** For reading: a text box further down does not pull him there. */
  reading?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const helping = useContext(HelpContext)?.open && !stays;

  useEffect(() => {
    const dialog = ref.current;
    if (open && !helping && dialog && !dialog.open) {
      dialog.showModal();
      if (!reading) dialog.querySelector("textarea")?.focus();
    }
    if ((!open || helping) && dialog?.open) dialog.close();
  }, [open, helping, reading]);

  // The next page of the same dialog. After a tap at the end of a long one he would land in the middle.
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [title]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // React also calls this for a dialog that closes inside this one.
      onClose={(event) => event.target === event.currentTarget && onClose()}
      className={`${page ? PAGE : CARD} overflow-y-auto overscroll-contain bg-ground text-ink backdrop:bg-[#0B2130]/55 lg:my-auto lg:max-w-xl lg:p-8`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="min-w-0 text-2xl font-semibold leading-tight wrap-anywhere">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={() => ref.current?.close()}
          className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
        >
          <Icon name="close" />
        </button>
      </div>
      {open && <div className="mt-4">{children}</div>}
    </dialog>
  );
}
