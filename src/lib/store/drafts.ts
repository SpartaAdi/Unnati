/** Unsaved text. localStorage because it must be written before iOS can close the app. */
const key = (name: string) => `unnati:draft:${name}`;

export function readDraft(name: string): string {
  try {
    return localStorage.getItem(key(name)) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(name: string, text: string): void {
  try {
    if (text) localStorage.setItem(key(name), text);
    else localStorage.removeItem(key(name));
  } catch {
    // No storage: typing still works, only the draft is lost.
  }
}

export function clearDraft(name: string): void {
  writeDraft(name, "");
}
