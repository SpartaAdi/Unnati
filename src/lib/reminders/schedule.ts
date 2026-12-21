export const DEFAULT_REMINDER_SLOTS = [
  "09:00",
  "12:00",
  "15:00",
  "18:00",
  "21:00",
] as const;

export const MIN_REMINDER_SLOTS = 4;
export const MAX_REMINDER_SLOTS = 6;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_NAG_MODE = false;
export const DEFAULT_NAG_INTERVAL_MINS = 10;
export const DEFAULT_MAX_NAGS = 1;
export const NAG_INTERVAL_OPTIONS = [5, 10, 15] as const;
export const MAX_NAGS_OPTIONS = [1, 2] as const;

export function isValidSlotTime(slot: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(slot);
}

export function slotToMinutes(slot: string): number {
  const [h, m] = slot.split(":").map(Number);
  return h * 60 + m;
}

export function normalizeSlots(rawSlots: unknown): string[] {
  if (!Array.isArray(rawSlots)) return [...DEFAULT_REMINDER_SLOTS];
  const unique = Array.from(
    new Set(
      rawSlots
        .map((s) => String(s ?? "").trim())
        .filter((s) => isValidSlotTime(s)),
    ),
  ).sort((a, b) => slotToMinutes(a) - slotToMinutes(b));

  if (unique.length < MIN_REMINDER_SLOTS) {
    return [...DEFAULT_REMINDER_SLOTS];
  }
  return unique.slice(0, MAX_REMINDER_SLOTS);
}

export interface LocalTimeParts {
  dateKey: string; // YYYY-MM-DD
  hour: number;
  minute: number;
  minutesOfDay: number;
  hhmm: string;
}

export function getLocalParts(now: Date, timeZone: string): LocalTimeParts {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const year = map.year ?? "1970";
  const month = map.month ?? "01";
  const day = map.day ?? "01";
  const hour = Number(map.hour === "24" ? "0" : (map.hour ?? "0"));
  const minute = Number(map.minute ?? "0");
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");

  return {
    dateKey: `${year}-${month}-${day}`,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
    hhmm: `${hh}:${mm}`,
  };
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Convert a local YYYY-MM-DD + HH:MM in an IANA timezone to a UTC ISO string.
 * Works accurately for fractional offsets (e.g. Asia/Kolkata +05:30) and DST.
 */
export function localSlotToUtcIso(
  dateKey: string,
  slotHHMM: string,
  timeZone: string,
): string {
  const [y, mo, d] = dateKey.split("-").map(Number);
  const [h, mi] = slotHHMM.split(":").map(Number);
  const targetAsUtc = Date.UTC(y, mo - 1, d, h, mi, 0, 0);

  let guess = targetAsUtc;
  for (let i = 0; i < 2; i += 1) {
    const local = getLocalParts(new Date(guess), timeZone);
    const [ly, lmo, ld] = local.dateKey.split("-").map(Number);
    const localAsUtc = Date.UTC(ly, lmo - 1, ld, local.hour, local.minute, 0, 0);
    const diffMs = targetAsUtc - localAsUtc;
    guess += diffMs;
    if (diffMs === 0) break;
  }

  return new Date(guess).toISOString();
}

export interface DueReminder {
  slot: string;
  attempt: number; // 0 = initial ping, 1..maxNags = nag ping
  isNag: boolean;
  sentKey: string;
  slotStartedAtIso: string;
}

export function evaluateDueReminder(params: {
  now: Date;
  enabled: boolean;
  timezone: string;
  slots: string[];
  nagMode: boolean;
  nagIntervalMins: number;
  maxNags: number;
  lastSentKey: string | null;
}): DueReminder | null {
  const {
    now,
    enabled,
    timezone,
    nagMode,
    nagIntervalMins,
    maxNags,
    lastSentKey,
  } = params;

  if (!enabled) return null;

  const slots = normalizeSlots(params.slots);
  const interval = Math.max(1, Math.min(15, Math.round(nagIntervalMins || DEFAULT_NAG_INTERVAL_MINS)));
  const maxNagCount = Math.max(0, Math.min(2, Math.round(maxNags ?? DEFAULT_MAX_NAGS)));
  const local = getLocalParts(now, timezone);

  // Evaluate slots in reverse order so the latest active slot wins if two are close.
  for (let i = slots.length - 1; i >= 0; i -= 1) {
    const slot = slots[i];
    const diffMins = local.minutesOfDay - slotToMinutes(slot);
    if (diffMins < 0) continue;

    // Include a 2-minute jitter buffer for free external 1-min / 2-min crons.
    const maxWindowMins = nagMode ? interval * maxNagCount + 2 : 2;
    if (diffMins > maxWindowMins) continue;

    let attempt = 0;
    if (nagMode && diffMins >= interval) {
      attempt = Math.min(maxNagCount, Math.floor(diffMins / interval));
    }

    const sentKey = `${local.dateKey}|${slot}|${attempt}`;
    if (lastSentKey === sentKey) {
      return null;
    }

    return {
      slot,
      attempt,
      isNag: attempt > 0,
      sentKey,
      slotStartedAtIso: localSlotToUtcIso(local.dateKey, slot, timezone),
    };
  }

  return null;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
