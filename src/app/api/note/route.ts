import { createClient } from "@supabase/supabase-js";
import { readDigest } from "@/lib/coach/digest";
import { askGemini } from "@/lib/server/gemini";

/** A digest is well under this. */
const LARGEST = 4_000;

async function signedIn(request: Request): Promise<boolean> {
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

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Counts and labels in, one focus and one note out. Nothing is stored or logged here. */
export async function POST(request: Request): Promise<Response> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return new Response(null, { status: 204 });
  if (!(await signedIn(request))) return Response.json({ error: "Sign in first" }, { status: 401 });
  const text = await request.text();
  const digest = text.length <= LARGEST ? readDigest(parse(text)) : null;
  if (!digest) return Response.json({ error: "Not a digest" }, { status: 400 });
  try {
    return Response.json(await askGemini(digest, key), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "No answer" }, { status: 502 });
  }
}
