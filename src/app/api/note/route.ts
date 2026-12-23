import { readDigest } from "@/lib/coach/digest";
import { askForNote } from "@/lib/server/gemini";
import { parse, signedIn } from "@/lib/server/signed-in";

/** A digest is well under this. */
const LARGEST = 4_000;

/** Counts and labels in, one focus and one note out. Nothing is stored or logged here. */
export async function POST(request: Request): Promise<Response> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return new Response(null, { status: 204 });
  if (!(await signedIn(request))) return Response.json({ error: "Sign in first" }, { status: 401 });
  const text = await request.text();
  const digest = text.length <= LARGEST ? readDigest(parse(text)) : null;
  if (!digest) return Response.json({ error: "Not a digest" }, { status: 400 });
  try {
    return Response.json(await askForNote(digest, key), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "No answer" }, { status: 502 });
  }
}
