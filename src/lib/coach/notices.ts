/** The one notice about Claude's credit on Today. It stays until he closes it, on all his devices. */
import { addDays, type LocalDate, weekday } from "../day";
import type { RecordOf } from "../records";
import { creditNow, type CreditInput, weekUse } from "./credit";
import { answering, backNow, chosen, maybeLate } from "./who";

type Settings = Partial<RecordOf<"app_settings">> | undefined;
export type Notice = { keys: string[] } & (
  | { kind: "empty"; until: LocalDate }
  | { kind: "back" }
  /** `sunday`: the lines of that week belong here too, so that there is one card and not two. */
  | { kind: "near"; sunday: LocalDate | null }
  | { kind: "week"; sunday: LocalDate }
);

const MARKS = [95, 90];
/** The database keeps at most this many. */
const MOST = 20;

export function noticeNow(now: Omit<CreditInput, "settings"> & { settings: Settings }): Notice | null {
  const { settings, uses, today } = now;
  // He chose Gemini or Nobody himself. Claude's credit is no news to him then.
  if (chosen(settings) !== "claude") return null;
  const open = (key: string) => !settings?.closed?.includes(key);
  const { from, share } = creditNow({ ...now, settings: settings as CreditInput["settings"] });
  const instead = settings?.ai?.instead;

  // Only on the day that was meant. After "Claude is asked again tomorrow" there is no new credit to speak of.
  if (instead?.until === from) return { kind: "back", keys: [] };
  // Once while the new credit may only be late, and once more when Gemini stays for the whole month.
  const empty = `${maybeLate(today, from) ? "late" : "empty"}:${from}`;
  if (instead?.why === "empty" && today < instead.until && open(empty)) return { kind: "empty", until: instead.until, keys: [empty] };

  const last = addDays(today, -weekday(today));
  const week = `week:${last}`;
  const sunday = open(week) && weekUse(uses, last) > 0 ? last : null;
  // The highest one he has passed. Closing that closes the lower one with it.
  const mark = MARKS.find((m) => share * 100 >= m);
  const near = `${mark}:${from}`;
  if (mark && open(near) && answering(settings, today) === "claude")
    return { kind: "near", sunday, keys: sunday ? [near, week] : [near] };
  return sunday ? { kind: "week", sunday, keys: [week] } : null;
}

/** What to save when he closes it. */
export const closeNotice = ({ kind, keys }: Notice, settings: Settings): Partial<RecordOf<"app_settings">> =>
  kind === "back" ? backNow() : { closed: [...(settings?.closed ?? []), ...keys].slice(-MOST) };
