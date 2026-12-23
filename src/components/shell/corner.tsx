"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Guide } from "@/features/help/guide";
import { setCovered, useCovered } from "@/lib/cover";
import { TAB_LABELS, type Tab } from "@/lib/tabs";
import { Icon } from "./icons";

const ROUND = "flex size-11 items-center justify-center rounded-full";

/** Top right on every page, above the title on iPhone and next to it on a Mac. */
export function Corner({ tab }: { tab: Tab }) {
  const covered = useCovered();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <div className="absolute right-3 top-[env(safe-area-inset-top)] flex lg:right-14 lg:top-12 lg:gap-1">
        <button type="button" aria-label="How this page works" onClick={() => setAsking(true)} className={ROUND}>
          <Icon name="help" />
        </button>
        <button type="button" aria-label="Cover this page" aria-pressed={covered} onClick={() => setCovered(!covered)} className={ROUND}>
          <Icon name={covered ? "covered" : "eye"} />
        </button>
      </div>
      <Dialog page reading open={asking} onClose={() => setAsking(false)} title={`How ${TAB_LABELS[tab]} works`}>
        <Guide tab={tab} />
      </Dialog>
    </>
  );
}

/** Everything of his on a page. The style in globals.css takes it away, for the eye and for the keyboard. */
export function UnderCover({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <>
      <div data-cover-note className={className}>
        <p className="text-muted">This page is covered.</p>
        <Button className="mt-5" onClick={() => setCovered(false)}>
          Show
        </Button>
      </div>
      <div data-under-cover className={className}>
        {children}
      </div>
    </>
  );
}
