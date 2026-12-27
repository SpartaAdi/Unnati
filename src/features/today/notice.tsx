"use client";

import { useState } from "react";
import { Icon } from "@/components/shell/icons";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { SpeedDialog } from "@/features/coach/speed";
import { creditNow, paceLine, sumLine, usedLine, weekUse } from "@/lib/coach/credit";
import { closeNotice, type Notice, noticeNow } from "@/lib/coach/notices";
import { switchTo } from "@/lib/coach/who";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, type LocalDate, monthDay } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

type Settings = Partial<RecordOf<"app_settings">>;

/** What there is to say about Claude's credit. It stays until he closes it, on every device. */
export function ClaudeNotice({ today }: { today: LocalDate }) {
  const settings = useRecords("app_settings")[0];
  const uses = useRecords("ai_use");
  const { change } = useSettings();
  const [reading, setReading] = useState(false);
  const now = { settings, uses, today };
  const notice = noticeNow(now);
  const credit = creditNow(now);

  /** Closes it, and saves what else he decided with it. */
  const close = (open: Notice, and: Settings = {}) => change({ ...closeNotice(open, settings), ...and });
  async function toSpeed(open: Notice, and?: Settings) {
    await close(open, and);
    setReading(true);
  }

  const say = (open: Notice): { title: string; lines: string[]; actions?: React.ReactNode } => {
    const pause = (until: LocalDate) => (
      <Button variant="quiet" onClick={() => close(open, switchTo("nobody", until))}>
        Pause till then
      </Button>
    );
    switch (open.kind) {
      case "week":
        return { title: "Claude this week", lines: [sumLine(credit, weekUse(uses, open.sunday)), paceLine(credit)] };
      case "near":
        return {
          title: `${Math.floor(credit.share * 100)}% of Claude's credit is used`,
          lines: [open.sunday ? `${sumLine(credit, weekUse(uses, open.sunday))} New credit on ${monthDay(credit.next)}.` : usedLine(credit)],
          actions: (
            <>
              <Button onClick={() => toSpeed(open, switchTo("gemini", credit.next))}>Bring Gemini up to speed</Button>
              {pause(credit.next)}
            </>
          ),
        };
      case "empty":
        return {
          title: "Claude's credit is used up",
          lines: [
            open.until === addDays(today, 1)
              ? "Gemini answers today. Tomorrow Claude is asked again."
              : `Gemini answers until the new credit on ${monthDay(open.until)}.`,
          ],
          actions: (
            <>
              <Button onClick={() => toSpeed(open)}>Bring Gemini up to speed</Button>
              {pause(open.until)}
            </>
          ),
        };
      case "back":
        return {
          title: "Claude is back",
          lines: [`There is new credit since ${monthDay(credit.from)}. Claude answers again.`],
          actions: <Button onClick={() => toSpeed(open)}>Bring Claude up to speed</Button>,
        };
    }
  };
  const said = notice && say(notice);
  return (
    <>
      {notice && said && (
        <section aria-labelledby="claude-notice" className="rounded-[28px] border border-ink/10 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="claude-notice" className="text-xl font-semibold leading-tight">
              {said.title}
            </h2>
            <button
              type="button"
              aria-label="Close this note"
              onClick={() => close(notice)}
              className="-mr-2.5 -mt-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
            >
              <Icon name="close" />
            </button>
          </div>
          {(notice.kind === "week" || notice.kind === "near") && <Bar share={credit.share} className="mt-3" />}
          <p className="mt-3">{said.lines.join(" ")}</p>
          {said.actions && <div className="mt-5 flex flex-wrap gap-3">{said.actions}</div>}
        </section>
      )}
      <SpeedDialog open={reading} onClose={() => setReading(false)} />
    </>
  );
}
