import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { digest, digestLines } from "@/lib/coach/digest";
import { check } from "./coach/make";

const URL_ = "https://project.example";
const b64 = (data: object | ArrayBuffer) =>
  Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : JSON.stringify(data)).toString("base64url");
const makeKeys = () => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
let keys: CryptoKeyPair;
let jwk: JsonWebKey;

async function token(claims: object = {}, signer = keys) {
  const body = `${b64({ alg: "ES256", typ: "JWT", kid: "k1" })}.${b64({
    sub: "a-person",
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 600,
    ...claims,
  })}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signer.privateKey, Buffer.from(body));
  return `${body}.${b64(signature)}`;
}

const facts = digest({ checks: [check({ note: "secret words" }, { pattern: "unheard" })], situations: [], sprint: null, date: "2026-12-21" });
const reply = (text: string) => ({ status: "completed", steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }] });
const GOOD = { focus: "If I'm cut off, I finish my point.", note: "You were not heard twice. Say one line early tomorrow." };
let google: ReturnType<typeof vi.fn<(init: RequestInit) => Promise<Response> | Response>>;

beforeAll(async () => {
  keys = await makeKeys();
  jwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), alg: "ES256", use: "sig", kid: "k1" } as JsonWebKey;
});
beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", URL_);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  google = vi.fn(() => Response.json(reply(JSON.stringify(GOOD))));
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `${URL_}/auth/v1/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
    if (url === "https://generativelanguage.googleapis.com/v1beta/interactions") return google(init);
    return Response.json({ message: "no" }, { status: 401 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function ask(body: unknown = facts, bearer?: string | null) {
  const { POST } = await import("@/app/api/note/route");
  const auth = bearer === undefined ? await token() : bearer;
  return POST(
    new Request("https://app.example/api/note", {
      method: "POST",
      headers: auth ? { authorization: `Bearer ${auth}` } : {},
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

it("sends the labels as sentences, asks for nothing to be kept, and returns a focus and a note", async () => {
  const response = await ask();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(GOOD);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const init = google.mock.calls[0][0];
  const sent = JSON.parse(String(init.body));
  expect(sent.input).toBe(digestLines(facts).join("\n"));
  expect(sent.store).toBe(false);
  expect(sent.model).toBe("gemini-3.5-flash-lite");
  expect(new Headers(init.headers).get("x-goog-api-key")).toBe("test-key");
  expect(String(init.body)).not.toContain("secret");
});

it("does nothing without a key", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  expect((await ask()).status).toBe(204);
  expect(google).not.toHaveBeenCalled();
});

it("answers only a signed-in person", async () => {
  const stranger = await makeKeys();
  const refused = [
    null,
    "nonsense",
    await token({}, stranger),
    await token({ exp: 1 }),
    await token({ role: "anon" }),
    `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: "a-person", role: "authenticated", exp: 9e9 })}.`,
  ];
  for (const bearer of refused) expect((await ask(facts, bearer)).status, String(bearer)).toBe(401);
  expect(google).not.toHaveBeenCalled();
});

it("refuses anything that is not a digest", async () => {
  for (const body of ["", "{", { words: "He cut me off" }, { ...facts, note: "He cut me off" }, " ".repeat(10_000)]) {
    expect((await ask(body)).status).toBe(400);
  }
  expect(google).not.toHaveBeenCalled();
});

it("a bad answer from Gemini is no answer", async () => {
  const wrong: (() => Response | Promise<Response>)[] = [
    () => new Response("busy", { status: 429 }),
    () => Promise.reject(new TypeError("network")),
    () => new Response("not json"),
    () => Response.json({ steps: [] }),
    () => Response.json(reply("not json")),
    () => Response.json(reply(JSON.stringify({ focus: "ok" }))),
    () => Response.json(reply(JSON.stringify({ ...GOOD, note: "x".repeat(400) }))),
    () => Response.json(reply(JSON.stringify({ ...GOOD, note: "Read https://bad.example" }))),
    () => Response.json(reply(JSON.stringify({ ...GOOD, note: "You could end your life." }))),
  ];
  for (const answer of wrong) {
    google.mockImplementationOnce(answer);
    expect((await ask()).status, answer.toString()).toBe(502);
  }
});

it("takes Markdown out", async () => {
  google.mockImplementationOnce(() =>
    Response.json(reply(JSON.stringify({ focus: "**If** I'm cut off,\n`I` pause.", note: "# Good\n* You did it." }))),
  );
  expect(await (await ask()).json()).toEqual({ focus: "If I'm cut off, I pause.", note: "Good You did it." });
});
