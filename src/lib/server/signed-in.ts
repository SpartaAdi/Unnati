import { createClient } from "@supabase/supabase-js";

/** The person's token, checked against this project's own keys, or null. */
export async function signedIn(request: Request): Promise<string | null> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  try {
    const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await auth.getClaims(token);
    // The public key of the app is a valid token too, but it belongs to nobody.
    return data?.claims.role === "authenticated" && data.claims.sub ? token : null;
  } catch {
    return null;
  }
}

export const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
