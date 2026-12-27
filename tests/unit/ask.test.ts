import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askCoach } from "@/lib/coach/ask";
import { countAsk, meter, noteAnswer } from "@/lib/coach/meter";
import { ANSWERS, ASKS } from "./coach/ask-samples";
import { memoryStorage } from "./memory-storage";

const session = vi.hoisted(() => ({ value: { access_token: "token" } as object | null, renewed: () => {} }));
vi.mock("@/lib/auth/session", () => ({
  getClient: () => ({ auth: { getSession: async () => (session.renewed(), { data: { session: session.value } }) } }),
}));

let server: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response> | Response>>;
beforeEach(() => {
  session.value = { access_token: "token" };
  session.renewed = () => {};
  server = vi.fn(() => Response.json(ANSWERS.tough));
  vi.stubGlobal("fetch", server);
  vi.stubGlobal("localStorage", memoryStorage());
});
afterEach(() => vi.unstubAllGlobals());
const sent = () => JSON.parse(String(server.mock.calls[0][1].body));

describe("asking", () => {
  it("sends every word as he wrote it, and says whom it is for and which day it is", async () => {
    const text = "Vikram cut me off twice. He owes me 45,000 rupees. vikram@brightwave.example, 98765 43210";
    const got = await askCoach({ ...ASKS.tough, text }, "claude", "2026-12-28", () => true);
    expect(sent()).toEqual({ ...ASKS.tough, text });
    const [url, { headers }] = server.mock.calls[0];
    expect(url).toBe("/api/coach");
    expect(new Headers(headers).get("authorization")).toBe("Bearer token");
    expect(new Headers(headers).get("x-unnati-ai")).toBe("claude");
    expect(new Headers(headers).get("x-unnati-day")).toBe("2026-12-28");
    expect(got.answer).toEqual(ANSWERS.tough);
  });

  it("finds a word he used also when it starts a new line", async () => {
    const story = "You think that a forgotten medicine makes you weak.";
    server.mockImplementation(() => Response.json({ ...ANSWERS.tough, story }));
    const text = "A long day.\nMedicine forgotten again.\n\"So what?\" he said.";
    expect((await askCoach({ ...ASKS.tough, text }, "claude", "2026-12-28", () => true)).answer).toMatchObject({ story });
    expect((await askCoach({ ...ASKS.tough, text: "A long day." }, "claude", "2026-12-28", () => true)).answer).toBeNull();
  });

  it("passes danger on", async () => {
    server.mockImplementation(() => Response.json({ danger: true }));
    expect((await askCoach(ASKS.tough, "gemini", "2026-12-28", () => true)).answer).toEqual({ danger: true });
  });

  it.each<[string, () => Response | Promise<Response>, string]>([
    ["no key", () => new Response(null, { status: 204 }), "no_key"],
    ["used-up credit", () => Response.json({ error: "No credit left" }, { status: 402 }), "empty"],
    ["a refusal", () => Response.json({ error: "No answer" }, { status: 502 }), "failed"],
    ["no network", () => Promise.reject(new TypeError("network")), "failed"],
    ["something that is not an answer", () => Response.json({ hello: 1 }), "failed"],
    ["a name it never got", () => Response.json({ ...ANSWERS.tough, words: "Ask [Person 9]." }), "failed"],
    ["not even JSON", () => new Response("<html>"), "failed"],
  ])("%s is no answer", async (_, reply, why) => {
    server.mockImplementation(reply);
    expect(await askCoach(ASKS.tough, "gemini", "2026-12-28", () => true)).toEqual({ answer: null, why });
  });

  it("looks once more right before it sends whether it may still go", async () => {
    let may = true;
    session.renewed = () => (may = false);
    expect(await askCoach(ASKS.tough, "claude", "2026-12-28", () => may)).toEqual({ answer: null, why: "stopped" });
    expect(server).not.toHaveBeenCalled();
  });

  it("sends nothing without a session", async () => {
    session.value = null;
    expect(await askCoach(ASKS.tough, "gemini", "2026-12-28", () => true)).toEqual({ answer: null, why: "failed" });
    expect(server).not.toHaveBeenCalled();
  });
});

describe("the count of a day", () => {
  const day = new Date("2026-12-21T06:00:00.000Z");
  it("ends at 40, and starts again the next day", () => {
    for (let i = 0; i < 40; i++) expect(countAsk("2026-12-21")).toBe(true);
    expect(countAsk("2026-12-21")).toBe(false);
    expect(countAsk("2026-12-22")).toBe(true);
  });
  it("is not used up by the invented examples", () => {
    for (let i = 0; i < 60; i++) expect(countAsk("2026-12-21", true)).toBe(true);
    expect(countAsk("2026-12-21", true)).toBe(false);
    expect(countAsk("2026-12-21")).toBe(true);
  });
  it("remembers for each AI the last answer, and whether there is a key", () => {
    expect(meter()).toEqual({});
    noteAnswer("claude", "ok", day);
    expect(meter()).toEqual({ claude: { at: day.toISOString(), ok: true, connected: true } });
    noteAnswer("claude", "failed", new Date("2026-12-21T07:00:00.000Z"));
    noteAnswer("gemini", "no_key", day);
    expect(meter()).toEqual({ claude: { at: day.toISOString(), ok: false, connected: true }, gemini: { ok: false, connected: false } });
    // Out of credit is still connected.
    noteAnswer("claude", "empty", day);
    expect(meter().claude?.connected).toBe(true);
    noteAnswer("claude", "no_key", day);
    expect(meter().claude?.connected).toBe(false);
  });
  it("refuses rather than lose count when the browser has no storage", () => {
    const refuse = () => {
      throw new DOMException("no", "QuotaExceededError");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
    expect(countAsk("2026-12-21")).toBe(false);
    expect(meter()).toEqual({});
  });
});
