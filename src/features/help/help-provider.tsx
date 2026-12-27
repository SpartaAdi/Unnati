"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useCoach } from "@/features/write/use-coach";
import { HelpContext, useHelp } from "@/lib/help-context";

export function HelpProvider({ children }: { children: React.ReactNode }) {
  const { putAside } = useCoach();
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const value = useMemo(
    () => ({
      open,
      show,
      keep: async (text: string) => {
        await putAside(text);
        show();
      },
    }),
    [open, show, putAside],
  );
  return (
    <HelpContext value={value}>
      {children}
      <Dialog page stays open={open} onClose={() => setOpen(false)} title="You don't have to handle this alone.">
        <People onClose={() => setOpen(false)} />
      </Dialog>
    </HelpContext>
  );
}

const CALL = "flex min-h-14 items-center justify-center rounded-[28px] px-6 text-lg font-semibold";

/** Works offline, on every day it is needed. */
function People({ onClose }: { onClose(): void }) {
  return (
    <>
      <p className="text-lg">Please talk to someone now. Tele-MANAS is free, day and night, in many languages.</p>
      <div className="mt-6 flex flex-col gap-3">
        <a href="tel:14416" className={`${CALL} bg-action text-on-action`}>
          Call Tele-MANAS: 14416
        </a>
        <a href="tel:18008914416" className={`${CALL} bg-soft`}>
          1-800-891-4416
        </a>
      </div>
      <p className="mt-6">
        In danger right now?{" "}
        <a href="tel:112" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Call 112
        </a>
      </p>
      <p className="mt-2">You can also call someone you trust, and tell them what you wrote here.</p>
      <Button variant="quiet" className="mt-6" onClick={onClose}>
        Done
      </Button>
    </>
  );
}

/** Instead of advice, for the rest of a day with a private entry. */
export function Paused() {
  return (
    <>
      <p className="text-lg">No advice today. If it gets heavy, talk to someone.</p>
      <a href="tel:14416" className={`${CALL} mt-6 bg-action text-on-action`}>
        Call Tele-MANAS: 14416
      </a>
    </>
  );
}

/** The word check always misses some. So a person is one tap away wherever something is tough. */
export function TalkToSomeone({ className = "" }: { className?: string }) {
  const { show } = useHelp();
  return (
    <button
      type="button"
      onClick={show}
      className={`min-h-11 font-semibold text-muted underline-offset-4 hover:underline ${className}`}
    >
      Talk to someone
    </button>
  );
}
