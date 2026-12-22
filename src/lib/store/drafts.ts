/** Unsaved text. localStorage because it must be written before iOS can close the app. */
const PREFIX = "unnati:draft:";

export interface Draft {
  text: string;
  /** What the box showed before anything was typed. Empty for something new. */
  from: string;
  /** Unsaved text from before the entry changed elsewhere. Offered until it is used or replaced by a save. */
  older?: string;
}

export function readDraft(name: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? "null");
  } catch {
    return null;
  }
}

export function writeDraft(name: string, draft: Draft): void {
  const { text, from, older } = draft;
  if ((!text || text === from) && !older) return clearDraft(name);
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(draft));
  } catch {
    // No storage: typing still works, only the draft is lost.
  }
}

export function clearDraft(name: string): void {
  try {
    localStorage.removeItem(PREFIX + name);
  } catch {
    // Nothing was stored either.
  }
}

export function draftNames(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => key.slice(PREFIX.length));
  } catch {
    return [];
  }
}
