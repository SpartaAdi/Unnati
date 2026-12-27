"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { Setting } from "@/features/me/setting";
import type { Meter } from "@/lib/coach/meter";
import { AI_NAME, chosen, type Who } from "@/lib/coach/who";
import { useRecords, useSession, useSettings } from "@/lib/data-provider";
import { dayAndHour, monthDay } from "@/lib/day";
import { notConnected, reader, useAi } from "./coach-provider";
import { CreditCounter } from "./credit";
import { Examples } from "./examples";
import { SpeedDialog, speedLabel } from "./speed";

const OPTIONS = [
  ["claude", AI_NAME.claude],
  ["gemini", AI_NAME.gemini],
  ["nobody", "Nobody"],
] as const;

/** How it went the last time, on this device. */
function lately(who: Who, seen: Meter, timeZone: string): string {
  if (who === "nobody")
    return "Nothing is read for now. Claude or Gemini reads what you wrote meanwhile once you pick one, except what you keep here.";
  const last = seen[who];
  if (!last) return "";
  if (!last.connected) return reader(who, seen) === who ? notConnected(who) : "Claude is not connected yet. Gemini answers.";
  if (!last.ok) return "No answer the last time. The app used its own advice.";
  return last.at ? `Last answer: ${dayAndHour(new Date(last.at), timeZone)}.` : "";
}

export function WhoAnswers() {
  const { status } = useSession();
  const { timeZone } = useSettings();
  const { who, paused, seen, choose } = useAi();
  const settings = useRecords("app_settings")[0];
  const [open, setOpen] = useState<"speed" | "examples" | null>(null);
  const close = () => setOpen(null);
  const ready = status === "ready";
  // Someone else answers in Claude's place, and only until its next credit.
  const until = chosen(settings) === "claude" && who !== "claude" ? settings?.ai?.instead?.until : undefined;
  return (
    <Setting title="Who answers" hint="Claude, with Gemini as the backup.">
      {/* A change made before the saved data is open would be lost. */}
      <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-5">
        <div>
          <Chips<Who> label="Who answers" labelClass="sr-only" options={OPTIONS} value={ready ? who : null} onPick={choose} />
          <p role="status" className="mt-3 text-[15px] text-muted empty:hidden">
            {!ready
              ? ""
              : until
                ? `Until ${monthDay(until)}, then Claude again.${who === "nobody" ? " It also reads what you write until then, except what you keep here." : ""}`
                : lately(who, seen, timeZone)}
          </p>
        </div>
        <CreditCounter />
        {ready && who !== "nobody" && !paused && (
          <div className="flex flex-wrap gap-3">
            <Button variant="quiet" onClick={() => setOpen("speed")}>
              {speedLabel(reader(who, seen))}
            </Button>
            <Button variant="quiet" onClick={() => setOpen("examples")}>
              Try an example
            </Button>
          </div>
        )}
      </fieldset>
      <SpeedDialog open={open === "speed"} onClose={close} />
      <Dialog page open={open === "examples"} onClose={close} title="Try an example">
        <Examples />
      </Dialog>
    </Setting>
  );
}
