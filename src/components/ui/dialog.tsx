"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/shell/icons";

/** On iPhone it sits at the top, so the keyboard never covers the text box. */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose(): void;
  title: string;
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
      className="mx-auto mt-[max(env(safe-area-inset-top),12px)] max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-xl overflow-y-auto rounded-[20px] bg-ground p-6 text-ink backdrop:bg-[#0B2130]/55 lg:my-auto lg:p-8"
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
