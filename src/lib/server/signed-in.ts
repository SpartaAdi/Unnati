import { createClient } from "@supabase/supabase-js";

/** Whether the request carries the token of a person, checked against this project's own keys. */
export async function signedIn(request: Request): Promise<boolean> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return false;
  try {
    const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await auth.getClaims(token);
    // The public key of the app is a valid token too, but it belongs to nobody.
    return data?.claims.role === "authenticated" && !!data.claims.sub;
  } catch {
    return false;
  }
}

export const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
