"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { FIELD } from "@/components/ui/field";
import { LongText } from "@/components/ui/long-text";
import { goToSide, SideButtons } from "@/components/ui/side-buttons";
import { Tick } from "@/components/ui/tick";
import { reader, useAi } from "@/features/coach/coach-provider";
import { already, pageDay } from "@/lib/coach/journal";
import { maySend } from "@/lib/coach/material";
import { AI_NAME } from "@/lib/coach/who";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, eveningDate, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { useNow } from "@/lib/use-now";
import { KEEP } from "./keep";
import { type Saved, useCoach } from "./use-coach";

type Check = RecordOf<"mood_checks">;
type Which = "today" | "yesterday" | "other";

const FIRST = "2000-01-01";
/** While he types a year, the field gives days like 0202-12-18. */
const isDay = (day: LocalDate | null, today: LocalDate): day is LocalDate => !!day && day >= FIRST && day <= today;

/** Until 4 am, today is still the evening before. */
function useToday(): LocalDate | null {
  const now = useNow();
  const { timeZone } = useSettings();
  return now && eveningDate(now, timeZone);
}

/** One day, up to today. Without the native field there is no calendar on an iPhone. */
function DayField({ label, value, today, onChange }: { label: string; value: LocalDate | null; today: LocalDate; onChange(day: LocalDate | null): void }) {
  const id = useId();
  const [typing, setTyping] = useState(false);
  const wrong = value && value > today ? "That day is still to come." : value && value < FIRST && !typing ? "Check the year." : null;
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="date"
        min={FIRST}
        max={today}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        aria-describedby={wrong ? `${id}-wrong` : undefined}
        className={`${FIELD} appearance-none lg:max-w-72`}
      />
      {wrong && (
        <p id={`${id}-wrong`} role="status" className="mt-2">
          {wrong}
        </p>
      )}
    </div>
  );
}

/** A page from his journal. He says which day it is from: nobody would notice a wrong one. */
export function JournalPage({ onSaved, onAlready }: { onSaved(saved: Saved): void; onAlready(entry: Check): void }) {
  const { save, understand } = useCoach();
  const checks = useRecords("mood_checks");
  const today = useToday();
  const [other, setOther] = useState(false);
  // The day itself and not its name, so it stays the same one when the box is open past 4 am.
  const [day, setDay] = useState<LocalDate | null>(null);
  const [kept, setKept] = useState(false);
  if (!today) return null;
  const yesterday = addDays(today, -1);
  const which: Which | null = other ? "other" : day === today ? "today" : day === yesterday ? "yesterday" : day ? "other" : null;
  const good = isDay(day, today);
  return (
    <>
      <Chips<Which>
        label="Which day is it from?"
        options={[
          ["today", "Today"],
          ["yesterday", "Yesterday"],
          ["other", "Another day"],
        ]}
        value={which}
        onPick={(next) => {
          setOther(next === "other");
          setDay(next === "today" ? today : next === "yesterday" ? yesterday : null);
        }}
      />
      <div className="mt-4 mb-7">
        {which === "other" ? (
          <DayField label="Choose the day" value={day} today={today} onChange={setDay} />
        ) : (
          day && <p className="text-muted">{pageDay(day, today)}</p>
        )}
      </div>
      <LongText
        ownCheck
        draftKey="journal"
        label="Paste the page here."
        onReturn={(text) => {
          if (good) goToSide(understand(text, null).side ?? "good");
          else document.querySelector<HTMLInputElement>("dialog[open] fieldset input")?.focus();
        }}
        buttons={({ submit, empty, tooLong }) => (
          <>
            <p className="mb-3 font-semibold">On the whole, was it good or tough?</p>
            <SideButtons
              disabled={empty || tooLong || !good}
              onPick={(side) =>
                submit(async (text) => {
                  const twin = already(checks, text);
                  if (twin) return onAlready(twin);
                  onSaved(await save(text, side, undefined, { source: "journal", local_date: day! }, kept));
                })
              }
            />
            {!empty && !good && (
              <p role="status" className="mt-3">
                Pick the day first.
              </p>
            )}
            <div className="mt-3">
              <Tick label={KEEP} checked={kept} onChange={setKept} />
            </div>
          </>
        )}
      />
    </>
  );
}

/** After an older page: who reads it, where he finds it, and room for the next one. */
export function Filed({ entry, onAnother, onClose }: { entry: Check; onAnother(): void; onClose(): void }) {
  const { on, who, seen } = useAi();
  const ai = reader(who, seen);
  return (
    <>
      <p className="text-lg">
        {on && ai !== "nobody" && maySend(entry) && `${AI_NAME[ai]} reads it for your next card. `}
        You find it in Growth, under Past days.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={onAnother}>Another page</Button>
        <Button variant="quiet" onClick={onClose}>
          Done
        </Button>
      </div>
    </>
  );
}

/** He pasted it before, here or on his other device. */
export function Already({ entry, onOpen, onAnother }: { entry: Check; onOpen(): void; onAnother(): void }) {
  const today = useToday();
  return (
    <>
      <p className="text-lg">{`It is under ${pageDay(entry.local_date, today ?? entry.local_date)}. Nothing was saved twice.`}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={onOpen}>Open it</Button>
        <Button variant="quiet" onClick={onAnother}>
          Another page
        </Button>
      </div>
    </>
  );
}

/** A page that stands under the wrong day. */
export function PageDay({ check, onMoved }: { check: Check; onMoved(): void }) {
  const { moveTo } = useCoach();
  const today = useToday();
  const [typed, setTyped] = useState<LocalDate | null>(check.local_date);
  if (!today) return null;
  return (
    <div className="mt-8 border-t border-soft pt-6">
      <DayField label="The day" value={typed} today={today} onChange={setTyped} />
      {isDay(typed, today) && typed !== check.local_date && (
        <Button
          variant="quiet"
          className="mt-3"
          onClick={async () => {
            await moveTo(check.id, typed);
            onMoved();
          }}
        >
          {`Move it to ${pageDay(typed, today)}`}
        </Button>
      )}
    </div>
  );
}
