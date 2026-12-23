/** Who is signed in on this device. The session lives in the browser: no cookies, no server check. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { deleteDB, openDB } from "idb";
import { clearMeter } from "../coach/meter";
import { fetchWithin } from "../fetch-within";
import { clearDraft, draftNames } from "../store/drafts";
import { clearSetup } from "../store/setup";

export const USER_KEY = "unnati:user";
const REQUEST_MS = 20_000;
let client: SupabaseClient | undefined;

export function getClient(): SupabaseClient {
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { storageKey: "unnati:session", detectSessionInUrl: false },
    global: { fetch: fetchWithin(REQUEST_MS) },
  });
  return client;
}

/** The person this device belongs to, known without asking the network. */
export const lastUser = () => localStorage.getItem(USER_KEY);

export async function canStore(): Promise<boolean> {
  try {
    localStorage.setItem("unnati:probe", "1");
    localStorage.removeItem("unnati:probe");
    (await openDB("unnati-probe", 1)).close();
    await deleteDB("unnati-probe");
    return true;
  } catch {
    return false;
  }
}

/** Returns the person's id, or what to tell them. */
export async function signInWith(
  email: string,
  password: string,
): Promise<{ id: string } | { problem: string }> {
  try {
    const { data, error } = await getClient().auth.signInWithPassword({ email: email.trim(), password });
    if (data.user) return { id: data.user.id };
    if (error?.code === "invalid_credentials") return { problem: "That email or password isn't right." };
    if (error?.status === 429) return { problem: "Too many tries. Wait a minute, then try again." };
    if (error?.name === "AuthRetryableFetchError") {
      return { problem: "Can't reach the server. Check your connection and try again." };
    }
  } catch {
    // Falls through to the general message.
  }
  return { problem: "Couldn't sign in. Please try again." };
}

/** Works offline too: the device forgets the session even if the server can't be told. */
export async function forgetSession() {
  localStorage.removeItem(USER_KEY);
  draftNames().forEach(clearDraft);
  clearMeter();
  clearSetup();
  await getClient()
    .auth.signOut({ scope: "local" })
    .catch(() => {});
}
