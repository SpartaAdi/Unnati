import { readAsk } from "@/lib/coach/asks";
import { askGemini } from "@/lib/server/gemini";
import { parse, signedIn } from "@/lib/server/signed-in";

/** Two weeks of long entries. */
const LARGEST = 400_000;

/** One request in, one answer out. Nothing is stored or logged here, not even when it fails. */
export async function POST(request: Request): Promise<Response> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return new Response(null, { status: 204 });
  if (!(await signedIn(request))) return Response.json({ error: "Sign in first" }, { status: 401 });
  const text = await request.text();
  const ask = text.length <= LARGEST ? readAsk(parse(text)) : null;
  if (!ask) return Response.json({ error: "Not a request" }, { status: 400 });
  try {
    return Response.json(await askGemini(ask, key), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "No answer" }, { status: 502 });
  }
}
