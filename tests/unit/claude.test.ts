import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { KINDS } from "@/lib/coach/asks";
import { ANSWERS, ASKS } from "./coach/ask-samples";
import { keysOf, ready, token, URL_ } from "./signed";

/** Made up. The real names stand only in the server's settings. */
const MODELS = { strong: { model: "model-a", in: 4, out: 20 }, fast: { model: "model-b", in: 2, out: 10 } };
const reply = (value: unknown, more: object = {}) =>
  Response.json({
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "model-b",
    content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: JSON.stringify(value) }],
    stop_reason: "end_turn",
    usage: { input_tokens: 3_000, output_tokens: 700, cache_creation_input_tokens: null, cache_read_input_tokens: null },
    ...more,
  });
const refusal = (status: number, error: object) => Response.json({ type: "error", error, request_id: "r" }, { status, headers: { "retry-after": "0" } });
let claude: ReturnType<typeof vi.fn<(init: RequestInit) => Promise<Response> | Response>>;
let counted: ReturnType<typeof vi.fn<(init: RequestInit) => Promise<Response> | Response>>;
let google: ReturnType<typeof vi.fn<(url: string) => void>>;

beforeAll(ready);
beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-claude");
  vi.stubEnv("CLAUDE_MODELS", JSON.stringify(MODELS));
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", URL_);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T20:00:00Z") });
  claude = vi.fn(() => reply(ANSWERS.tough));
  counted = vi.fn(() => new Response(null, { status: 204 }));
  google = vi.fn();
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `${URL_}/auth/v1/.well-known/jwks.json`) return keysOf();
    if (url === `${URL_}/rest/v1/rpc/add_ai_use`) return counted(init);
    if (url === "https://api.anthropic.com/v1/messages") return claude(init);
    google(url);
    return new Response("no", { status: 500 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function ask(body: unknown = ASKS.tough, headers: Record<string, string> = {}) {
  const { POST } = await import("@/app/api/coach/route");
  return POST(
    new Request("https://app.example/api/coach", {
      method: "POST",
      headers: { authorization: `Bearer ${await token()}`, "x-unnati-ai": "claude", "x-unnati-day": "2026-12-29", ...headers },
      body: JSON.stringify(body),
    }),
  );
}
const sent = (call = 0) => JSON.parse(String(claude.mock.calls[call][0].body));
const cost = (call = 0) => JSON.parse(String(counted.mock.calls[call][0].body));

/** Every object in a shape, however deep. */
const objects = (shape: unknown): Record<string, unknown>[] =>
  typeof shape !== "object" || shape === null
    ? []
    : [...((shape as { type?: unknown }).type === "object" ? [shape as Record<string, unknown>] : []), ...Object.values(shape).flatMap(objects)];

it.each(KINDS)("%s goes to Claude and comes back", async (kind) => {
  claude.mockImplementationOnce(() => reply(ANSWERS[kind]));
  const response = await ask(ASKS[kind]);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(ANSWERS[kind]);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const quick = ["tough", "good", "message"].includes(kind);
  expect(sent()).toMatchObject({ model: quick ? "model-b" : "model-a", output_config: { effort: quick ? "low" : "medium", format: { type: "json_schema" } } });
  // Claude refuses these.
  for (const field of ["temperature", "thinking", "tool_choice"]) expect(sent()).not.toHaveProperty(field);
  const all = objects(sent().output_config.format.schema);
  expect(all.length).toBeGreaterThan(0);
  for (const one of all) expect(one.additionalProperties).toBe(false);
  expect(new Headers(claude.mock.calls[0][0].headers).get("authorization")).toBe("Bearer test-claude");
  expect(google).not.toHaveBeenCalled();
});

describe("what it costs", () => {
  it("is added to his day with his own token, before the reply goes out", async () => {
    await ask();
    // 3,000 at 2 dollars and 700 at 10 dollars for each million, in millionths of a dollar.
    expect(cost()).toEqual({ p_day: "2026-12-29", p_ai: "claude", p_micros: 13_000 });
    expect(new Headers(counted.mock.calls[0][0].headers).get("authorization")).toMatch(/^Bearer ey/);
  });

  it("counts by the price of the model that answered", async () => {
    claude.mockImplementationOnce(() => reply(ANSWERS.review));
    await ask(ASKS.review);
    expect(cost().p_micros).toBe(3_000 * 4 + 700 * 20);
  });

  it("counts an answer that can't be used, because it was paid for", async () => {
    const useless = [
      () => reply({ ...ANSWERS.tough, now: "scream" }),
      () => reply(ANSWERS.tough, { stop_reason: "max_tokens" }),
      () => reply({}, { stop_reason: "refusal", content: [] }),
      () => reply({}, { content: [{ type: "text", text: "not json" }] }),
      () => reply(ANSWERS.tough, { stop_reason: "schema_enforcement_failed" }),
    ];
    for (const [i, one] of useless.entries()) {
      claude.mockImplementationOnce(one);
      expect((await ask()).status, String(i)).toBe(502);
      expect(cost(i).p_micros).toBe(13_000);
    }
  });

  it("never costs him the reply when it can't be counted", async () => {
    counted.mockImplementationOnce(() => Promise.reject(new TypeError("network")));
    expect((await ask()).status).toBe(200);
    counted.mockImplementationOnce(() => Response.json({ message: "no" }, { status: 500 }));
    expect((await ask()).status).toBe(200);
  });

  it("takes only a day that can be today somewhere", async () => {
    for (const day of ["2026-12-20", "2027-01-05", "tomorrow", ""]) await ask(ASKS.tough, { "x-unnati-day": day });
    expect(counted.mock.calls.map((_, i) => cost(i).p_day)).toEqual(Array(4).fill("2026-12-28"));
  });
});

it("says that the credit is used up, in all the ways that Claude says it", async () => {
  const ways: [number, object][] = [
    [400, { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits." }],
    [402, { type: "billing_error", message: "Billing" }],
    [429, { type: "rate_limit_error", message: "Limit", details: { error_code: "enforced_spend_limit_reached" } }],
  ];
  for (const [status, error] of ways) {
    claude.mockImplementation(() => refusal(status, error));
    expect((await ask()).status, String(status)).toBe(402);
  }
  expect(counted).not.toHaveBeenCalled();
});

it("tries once more when Claude is busy, and then gives up", async () => {
  claude.mockImplementationOnce(() => refusal(529, { type: "overloaded_error", message: "Busy" }));
  expect((await ask()).status).toBe(200);
  expect(claude).toHaveBeenCalledTimes(2);
  claude.mockClear();
  claude.mockImplementation(() => refusal(529, { type: "overloaded_error", message: "Busy" }));
  expect((await ask()).status).toBe(502);
  expect(claude).toHaveBeenCalledTimes(2);
});

it("another refusal is no answer, and nothing is logged", async () => {
  const logs = (["log", "info", "warn", "error", "debug"] as const).map((name) => vi.spyOn(console, name));
  for (const status of [400, 401, 403, 404]) {
    claude.mockImplementationOnce(() => refusal(status, { type: "invalid_request_error", message: "No" }));
    expect((await ask()).status, String(status)).toBe(502);
  }
  for (const log of logs) expect(log).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

it("is not connected without a key, or without knowing what to ask", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect((await ask()).status).toBe(204);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-claude");
  for (const wrong of ["", "{", "{}", JSON.stringify({ strong: MODELS.strong }), JSON.stringify({ ...MODELS, fast: { model: "", in: 2, out: 10 } }), JSON.stringify({ ...MODELS, fast: { model: "m", in: "2", out: 10 } })]) {
    vi.stubEnv("CLAUDE_MODELS", wrong);
    expect((await ask()).status, wrong).toBe(204);
  }
  expect(claude).not.toHaveBeenCalled();
});

it("answers only a signed-in person, and asks Gemini for an older copy of the app", async () => {
  expect((await ask(ASKS.tough, { authorization: "Bearer nonsense" })).status).toBe(401);
  await ask(ASKS.tough, { "x-unnati-ai": "" });
  expect(claude).not.toHaveBeenCalled();
  expect(google).toHaveBeenCalledWith("https://generativelanguage.googleapis.com/v1beta/interactions");
});
