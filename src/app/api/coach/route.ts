import { type Ask, readAsk } from "@/lib/coach/asks";
import { askClaude, claudeSetup, NoCredit } from "@/lib/server/claude";
import { countUse, dayFrom } from "@/lib/server/count-use";
import { askGemini } from "@/lib/server/gemini";
import { parse, signedIn } from "@/lib/server/signed-in";

/** Two weeks of long entries, and what he told about himself. */
const LARGEST = 400_000;
/** The longest look back, with one more try. */
export const maxDuration = 120;

/** Asks the AI that the device names. An older copy of the app names none and means Gemini. */
function asks(request: Request): ((ask: Ask, token: string) => Promise<object | null>) | null {
  if (request.headers.get("x-unnati-ai") === "claude") {
    const setup = claudeSetup();
    return (
      setup &&
      (async (ask, token) => {
        const { answer, micros } = await askClaude(ask, setup);
        await countUse(token, dayFrom(request.headers.get("x-unnati-day")), "claude", micros);
        return answer;
      })
    );
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? (ask) => askGemini(ask, key) : null;
}

/** One request in, one answer out. Of his words nothing is stored or logged here, not even when it fails. */
export async function POST(request: Request): Promise<Response> {
  const ai = asks(request);
  if (!ai) return new Response(null, { status: 204 });
  const token = await signedIn(request);
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });
  const text = await request.text();
  const ask = text.length <= LARGEST ? readAsk(parse(text)) : null;
  if (!ask) return Response.json({ error: "Not a request" }, { status: 400 });
  try {
    const answer = await ai(ask, token);
    if (answer) return Response.json(answer, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof NoCredit) return Response.json({ error: "No credit left" }, { status: 402 });
  }
  return Response.json({ error: "No answer" }, { status: 502 });
}
