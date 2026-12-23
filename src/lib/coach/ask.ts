import { getClient } from "../auth/session";
import type { Digest, Note } from "./digest";

const PATIENCE_MS = 15_000;

/** Gemini's focus and note for tomorrow, or null for any reason at all. Nothing waits for it. */
export async function askForNote(digest: Digest): Promise<Note | null> {
  try {
    const { data } = await getClient().auth.getSession();
    if (!data.session) return null;
    const response = await fetch("/api/note", {
      method: "POST",
      signal: AbortSignal.timeout(PATIENCE_MS),
      headers: { authorization: `Bearer ${data.session.access_token}`, "content-type": "application/json" },
      body: JSON.stringify(digest),
    });
    return response.status === 200 ? ((await response.json()) as Note) : null;
  } catch {
    return null;
  }
}
