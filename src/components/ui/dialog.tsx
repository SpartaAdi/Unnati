"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/shell/icons";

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
  children,
}: {
  open: boolean;
  onClose(): void;
  title: string;
  /** For writing: fills the screen on iPhone. */
  page?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("textarea")?.focus();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`${page ? PAGE : CARD} overflow-y-auto overscroll-contain bg-ground text-ink backdrop:bg-[#0B2130]/55 lg:my-auto lg:max-w-xl lg:p-8`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-2xl font-semibold leading-tight">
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
