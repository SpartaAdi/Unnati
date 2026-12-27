"use client";

import { useState } from "react";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { aside } from "@/features/write/views";
import { type Credit, creditNow, paceLine, usedLine } from "@/lib/coach/credit";
import { setRight } from "@/lib/coach/who";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

/** Claude's credit as of now, or null until the page runs in a browser. */
export function useCredit(): Credit | null {
  const now = useNow();
  const { timeZone } = useSettings();
  const settings = useRecords("app_settings")[0];
  const uses = useRecords("ai_use");
  return now && creditNow({ settings, uses, today: localDate(now, timeZone) });
}

/** The counter in Me. It adds up by itself, and he can set it right. */
export function CreditCounter() {
  const credit = useCredit();
  const [open, setOpen] = useState(false);
  if (!credit) return null;
  return (
    <div>
      <Bar share={credit.share} className="max-w-sm" />
      <p className="mt-3">{usedLine(credit)}</p>
      {credit.used > 0 && credit.used < credit.amount && <p className="text-[15px] text-muted">{paceLine(credit)}</p>}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={aside}>
        Set it right
      </button>
      {open && <SetRight credit={credit} onDone={() => setOpen(false)} />}
    </div>
  );
}

function SetRight({ credit, onDone }: { credit: Credit; onDone(): void }) {
  const { timeZone, change } = useSettings();
  const { all } = useStore();
  const [used, setUsed] = useState(String(Math.round(credit.used)));
  const [amount, setAmount] = useState(String(credit.amount));
  const [day, setDay] = useState(String(credit.day));
  const [problem, setProblem] = useState("");
  const number = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : NaN);

  async function save() {
    const said = { used: number(used), amount: number(amount), day: number(day) };
    if (!(said.amount > 0 && said.amount <= 10_000)) return setProblem("The monthly credit needs to be a number above 0.");
    if (!(said.used >= 0 && said.used <= said.amount)) return setProblem(`Used needs to be between 0 and ${said.amount}.`);
    if (!(Number.isInteger(said.day) && said.day >= 1 && said.day <= 31)) return setProblem("The day needs to be from 1 to 31.");
    await change(setRight({ settings: all("app_settings")[0], uses: all("ai_use"), today: localDate(new Date(), timeZone) }, said));
    onDone();
  }
  return (
    <div className="mt-2 flex max-w-sm flex-col gap-4">
      <p className="text-[15px] text-muted">
        Claude doesn&apos;t tell the app what is left, so it adds up each reply. Your billing page has the exact number.
      </p>
      <Field label="Used so far, in $" inputMode="decimal" value={used} onChange={(e) => setUsed(e.target.value)} />
      <Field label="Credit each month, in $" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Field label="Day of the new credit" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} />
      <p role="alert" className="empty:hidden">
        {problem}
      </p>
      <Button className="self-start" onClick={save}>
        Save
      </Button>
    </div>
  );
}
