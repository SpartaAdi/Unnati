/** The only place that turns a moment into a day. Never slice a UTC string for this. */
export type LocalDate = string; // YYYY-MM-DD

/** Making one is slow, and every entry is dated many times over. */
const clocks = new Map<string, Intl.DateTimeFormat>();
function clockIn(timeZone: string): Intl.DateTimeFormat {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    clocks.set(timeZone, clock);
  }
  return clock;
}

function parts(at: Date, timeZone: string) {
  return Object.fromEntries(clockIn(timeZone).formatToParts(at).map((p) => [p.type, p.value]));
}

export function localDate(at: Date, timeZone: string): LocalDate {
  const p = parts(at, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Minutes since local midnight, 0 to 1439. */
export function localMinutes(at: Date, timeZone: string): number {
  const p = parts(at, timeZone);
  return Number(p.hour) * 60 + Number(p.minute);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = date.split("-").map(Number);
  return localDate(new Date(Date.UTC(year, month - 1, day + days)), "UTC");
}

/** The last moment of a day, where he is. */
export function endOf(date: LocalDate, timeZone: string): Date {
  const midnight = Date.parse(addDays(date, 1));
  // How far his clock is ahead of UTC. Asked twice, because the clocks may change that very day.
  const ahead = (at: number) => {
    const p = parts(new Date(at), timeZone);
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`) - at;
  };
  return new Date(midnight - ahead(midnight - ahead(midnight) - 60_000) - 1);
}

/** The day an evening belongs to: before 4 am it is still the day before. */
export function eveningDate(at: Date, timeZone: string): LocalDate {
  const today = localDate(at, timeZone);
  return localMinutes(at, timeZone) < 4 * 60 ? addDays(today, -1) : today;
}

/** 0 on a Sunday, 6 on a Saturday. */
export const weekday = (date: LocalDate): number => new Date(`${date}T00:00:00Z`).getUTCDay();

const inMonth = (year: number, month: number, day: number): LocalDate => {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return localDate(new Date(Date.UTC(year, month - 1, Math.min(day, last))), "UTC");
};
/** The latest day up to `date` with this number in its month. A shorter month has its last day instead. */
export function lastMonthly(date: LocalDate, day: number): LocalDate {
  const [year, month] = date.split("-").map(Number);
  const here = inMonth(year, month, day);
  return here <= date ? here : inMonth(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1, day);
}
/** The first one after `date`. */
export function nextMonthly(date: LocalDate, day: number): LocalDate {
  const [year, month] = date.split("-").map(Number);
  const here = inMonth(year, month, day);
  return here > date ? here : inMonth(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, day);
}

export function isTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

/** 840 becomes "2 pm" */
export function hourLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

/** 840 becomes "2 pm", 870 becomes "2:30 pm" */
export function clockLabel(minutes: number): string {
  const [hour, half] = hourLabel(minutes).split(" ");
  const rest = minutes % 60;
  return rest ? `${hour}:${String(rest).padStart(2, "0")} ${half}` : `${hour} ${half}`;
}

/** "Tuesday, 3 pm" */
export function dayAndHour(at: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long" }).format(at);
  return `${day}, ${hourLabel(localMinutes(at, timeZone))}`;
}

/** "2:20 pm" */
export function timeLabel(at: Date, timeZone: string): string {
  const minutes = localMinutes(at, timeZone);
  const [hour, half] = hourLabel(minutes).split(" ");
  return `${hour}:${String(minutes % 60).padStart(2, "0")} ${half}`;
}

/** "Sunday 20 December" */
export function dateLabel(date: LocalDate): string {
  const at = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(at);
}

/** "21 January" */
export function monthDay(date: LocalDate): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${date}T00:00:00Z`));
}

/** "14 Dec" */
export function shortDate(date: LocalDate): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${date}T00:00:00Z`));
}

/** "December 2026", "November to December 2026", "November 2026 to January 2027" */
export function monthsLabel(from: LocalDate, to: LocalDate): string {
  const label = (date: LocalDate, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", ...options }).format(new Date(`${date}T00:00:00Z`));
  const [first, last] = [from, to].map((date) => label(date, { year: "numeric" }));
  if (first === last) return last;
  return `${from.slice(0, 4) === to.slice(0, 4) ? label(from, {}) : first} to ${last}`;
}

export type Part = "morning" | "afternoon" | "evening" | "night";
export function partOfDay(at: Date, timeZone: string): Part {
  const hour = localMinutes(at, timeZone) / 60;
  return hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : hour >= 17 && hour < 21 ? "evening" : "night";
}
