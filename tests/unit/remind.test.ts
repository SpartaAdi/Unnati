import { createECDH, randomBytes } from "node:crypto";
import * as ece from "http_ece";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRemind } from "@/lib/reminders/remind";
import { ANNA, BEN, SERVICE } from "../db/harness";
import { SECRET_KEY, startFakeSupabase } from "../fake-supabase/server";

const DAY = "2026-12-21";
const at = (time: string) => new Date(`${DAY}T${time}:00+05:30`);
const ORIGIN = "https://unnati.example";
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

/** A device that can read what is sent to it. */
function device(endpoint: string) {
  const keys = createECDH("prime256v1");
  keys.generateKeys();
  const auth = randomBytes(16);
  return {
    endpoint,
    p256dh: b64(keys.getPublicKey()),
    auth: b64(auth),
    read: (body: Uint8Array) =>
      JSON.parse(ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: keys, authSecret: b64(auth) }).toString()),
  };
}
const phone = device("https://web.push.apple.com/phone-secret-address");
const mac = device("https://fcm.googleapis.com/fcm/send/mac-secret-address");
const devices = [phone, mac];

let supabase: Awaited<ReturnType<typeof startFakeSupabase>>;
let answers: Record<string, number | "no answer">;
let sent: { endpoint: string; headers: Headers; message: { title: string; body: string; open: string } }[];
let logged: string[];

beforeAll(async () => {
  supabase = await startFakeSupabase();
});
afterAll(() => supabase.close());
beforeEach(async () => {
  await fetch(`${supabase.url}/__test/reset`, { method: "POST" });
  answers = {};
  sent = [];
  logged = [];
  for (const how of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, how).mockImplementation((...all) => void logged.push(all.map(String).join(" ")));
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  // Whatever happened, no device address, key or entry ends up in the logs.
  expect(logged.join("\n")).not.toMatch(/secret-address|push\.apple|googleapis|zebra/);
});

const service = <T>(sql: string, params: unknown[] = []) => supabase.db.as(SERVICE).query<{ r: T }>(sql, params).then(([row]) => row.r);
const callKey = async () => (await service<{ call: string }>("select public.reminder_keys(null, null) as r")).call;
const register = (user: string, d: typeof phone) =>
  supabase.db.as(user).query("select public.save_device($1, $2, $3, $4, $5)", [d.endpoint, d.p256dh, d.auth, ORIGIN, "Test"]);
const left = async () =>
  (await service<{ devices: { endpoint: string }[] }[]>("select public.reminder_facts() as r")).flatMap((f) => f.devices.map((d) => d.endpoint));

const push: typeof fetch = async (url, init) => {
  const to = devices.find((d) => d.endpoint === String(url))!;
  const body = new Uint8Array(await new Response(init!.body).arrayBuffer());
  sent.push({ endpoint: to.endpoint, headers: new Headers(init!.headers), message: to.read(body) });
  const answer = answers[to.endpoint] ?? 201;
  if (answer === "no answer") throw new TypeError(`could not reach ${to.endpoint}`);
  return new Response(null, { status: answer });
};
const ask = (time: string, init: RequestInit) =>
  handleRemind(new Request("https://project.example/functions/v1/remind", { method: "POST", ...init }), {
    url: supabase.url,
    key: SECRET_KEY,
    now: () => at(time),
    send: push,
  });
const timer = async (time: string) => (await ask(time, { headers: { "x-call-key": await callKey() }, body: "{}" })).json();
const tokenOf = (email: string) => `Bearer ${supabase.session(email).access_token}`;
const test = (email: string, endpoint: string) =>
  ask("12:00", { headers: { authorization: tokenOf(email) }, body: JSON.stringify({ endpoint }) });

describe("the timer", () => {
  it("must show its key", async () => {
    await register(ANNA, phone);
    for (const shown of [null, "", "wrong", `${await callKey()}0`, (await callKey()).replace(/.$/, "x")]) {
      expect((await ask("10:00", { headers: shown === null ? {} : { "x-call-key": shown } })).status).toBe(401);
    }
    expect(sent).toEqual([]);
  });

  it("sends each device the same message, and it can be read", async () => {
    await register(ANNA, phone);
    await register(ANNA, mac);
    expect(await timer("10:00")).toEqual({ sent: 2 });
    expect(sent.map((s) => s.endpoint).sort()).toEqual([mac.endpoint, phone.endpoint].sort());
    for (const { message, headers } of sent) {
      expect(message).toEqual({ title: "Mood Check", body: "How is it going so far?", open: "/pulse" });
      expect([headers.get("ttl"), headers.get("topic"), headers.get("urgency")]).toEqual(["10800", "unnati", "high"]);
      const claims = JSON.parse(Buffer.from(/t=[^.]+\.([^.]+)/.exec(headers.get("authorization")!)![1], "base64url").toString());
      expect(claims.sub).toBe("https://unnati-rouge.vercel.app");
    }
  });

  const card = (date: string, practice: string, done: boolean | null = null) =>
    supabase.db
      .as(ANNA)
      .query("insert into daily_cards (id, local_date, practice, practice_done) values (gen_random_uuid(), $1, $2, $3)", [date, practice, done]);
  it("brings today's practice, and not tomorrow's", async () => {
    await register(ANNA, phone);
    await card(DAY, "thank");
    await card("2026-12-22", "walk");
    await timer("10:00");
    await timer("14:00");
    await timer("18:00");
    expect(sent.map((s) => [s.message.body, s.message.open])).toEqual([
      ["How is it going so far?\nToday's practice: thank one person today.", "/pulse"],
      ["How is it going so far?", "/pulse"],
      ["How is it going so far?\nDid you get to today's practice?", "/today"],
    ]);
  });
  it("says since when: his last entry, in his time zone", async () => {
    await register(ANNA, phone);
    const entry = (time: string, day = DAY) =>
      supabase.db
        .as(ANNA)
        .query("insert into mood_checks (id, local_date, created_at, note) values (gen_random_uuid(), $1, $2, 'zebra')", [day, `${day}T${time}:00+05:30`]);
    await entry("21:10", "2026-12-20");
    await timer("10:00");
    await entry("11:05");
    await timer("14:00");
    expect(sent.map((s) => s.message.body)).toEqual([
      "How have you been since 9:10 pm yesterday?",
      "How have you been since 11:05 am today?",
    ]);
    expect(JSON.stringify(sent)).not.toContain("zebra");
  });
  it("goes by the day in his time zone", async () => {
    await register(ANNA, phone);
    await supabase.db
      .as(ANNA)
      .query("insert into app_settings (id, local_date, time_zone) values (gen_random_uuid(), $1, 'America/New_York')", [DAY]);
    await card("2026-12-20", "thank");
    await card(DAY, "walk", true);
    expect(await timer("04:30")).toEqual({ sent: 1 }); // 18:00 on the 20th in New York
    expect(sent[0].message.body).toBe("How is it going so far?\nDid you get to today's practice?");
  });
  it("says the usual line once it is done", async () => {
    await register(ANNA, phone);
    await card(DAY, "thank", true);
    await timer("18:00");
    expect(sent[0].message).toMatchObject({ body: "How is it going so far?", open: "/pulse" });
  });

  it("a repeat is the same message: with the browser closed only the newest one arrives, so it must show anywhere", async () => {
    await register(ANNA, phone);
    await supabase.db
      .as(ANNA)
      .query("insert into app_settings (id, local_date, repeat_minutes, repeat_count) values (gen_random_uuid(), $1, 10, 2)", [DAY]);
    for (const time of ["10:00", "10:10", "10:20", "10:30"]) await timer(time);
    expect(new Set(sent.map((s) => JSON.stringify(s.message))).size).toBe(1);
    expect(Object.keys(sent[0].message as object).sort()).toEqual(["body", "open", "title"]);
  });

  it("sends nothing when nothing is due", async () => {
    await register(ANNA, phone);
    expect(await timer("12:00")).toEqual({ sent: 0 });
  });

  it("never sends one twice, even when two runs overlap", async () => {
    await register(ANNA, phone);
    const both = await Promise.all([timer("10:00"), timer("10:00")]);
    expect(both.map((r) => r.sent).sort()).toEqual([0, 1]);
    expect(await timer("10:05")).toEqual({ sent: 0 });
    expect(sent).toHaveLength(1);
  });

  it("does not send again when he moves a time that already came", async () => {
    await register(ANNA, phone);
    await timer("14:00");
    await supabase.db
      .as(ANNA)
      .query("insert into app_settings (id, local_date, slot_times) values (gen_random_uuid(), $1, $2)", [DAY, ["10:00", "14:20", "18:00", "21:00"]]);
    expect(await timer("14:20")).toEqual({ sent: 0 });
    expect(await timer("18:00")).toEqual({ sent: 1 });
  });

  it("does not repeat a check-in from earlier when he moves its time", async () => {
    await register(ANNA, phone);
    await timer("14:00");
    await supabase.db.exec("update public.reminder_log set sent_at = now() - interval '110 minutes'");
    await supabase.db.as(ANNA).query(
      `insert into app_settings (id, local_date, slot_times, repeat_minutes, repeat_count)
       values (gen_random_uuid(), $1, $2, 10, 1)`,
      [DAY, ["10:00", "15:40", "18:00", "21:00"]],
    );
    expect([await timer("15:40"), await timer("15:50")]).toEqual([{ sent: 0 }, { sent: 0 }]);
  });

  it("follows his settings, and is quiet after he has written", async () => {
    await register(ANNA, phone);
    await supabase.db.as(ANNA).query(
      `insert into app_settings (id, local_date, time_zone, repeat_minutes, repeat_count)
       values (gen_random_uuid(), $1, 'Asia/Singapore', 10, 1)`,
      [DAY],
    );
    expect(await timer("07:30")).toEqual({ sent: 1 }); // 10:00 in Singapore
    expect(await timer("07:40")).toEqual({ sent: 1 }); // the repeat
    await supabase.db
      .as(ANNA)
      .query("insert into mood_checks (id, local_date, created_at, note) values (gen_random_uuid(), $1, $2, 'zebra')", [DAY, at("11:20").toISOString()]);
    expect(await timer("11:30")).toEqual({ sent: 0 }); // 14:00 in Singapore
  });

  it("uses India when the saved time zone is not a real one", async () => {
    await register(ANNA, phone);
    await supabase.db.as(ANNA).query("insert into app_settings (id, local_date, time_zone) values (gen_random_uuid(), $1, 'Mars/Base')", [DAY]);
    expect(await timer("10:00")).toEqual({ sent: 1 });
  });

  it.each([404, 410])("forgets a device that is gone (%i), and still reaches the other", async (status) => {
    await register(ANNA, phone);
    await register(ANNA, mac);
    answers[phone.endpoint] = status;
    expect(await timer("10:00")).toEqual({ sent: 1 });
    expect(await left()).toEqual([mac.endpoint]);
    expect(await timer("10:05")).toEqual({ sent: 0 });
  });

  it.each([503, 429, "no answer"] as const)("tries again when nobody got it (%s)", async (answer) => {
    await register(ANNA, phone);
    answers[phone.endpoint] = answer;
    expect(await timer("10:00")).toEqual({ sent: 0 });
    delete answers[phone.endpoint];
    expect(await timer("10:05")).toEqual({ sent: 1 });
    expect(await left()).toEqual([phone.endpoint]);
  });

  it("does not repeat it for one device because another had a hiccup", async () => {
    await register(ANNA, phone);
    await register(ANNA, mac);
    answers[mac.endpoint] = 503;
    expect(await timer("10:00")).toEqual({ sent: 1 });
    delete answers[mac.endpoint];
    expect(await timer("10:05")).toEqual({ sent: 0 });
  });

  it("keeps the same signing keys", async () => {
    await register(ANNA, phone);
    await timer("10:00");
    await timer("14:00");
    const [first, second] = sent.map((s) => /k=([\w-]+)/.exec(s.headers.get("authorization")!)![1]);
    expect(first).toBe(second);
    expect((await supabase.db.as(ANNA).query<{ r: string }>("select public.push_public_key() as r"))[0].r).toBe(first);
  });

  it("says so when the database is away", async () => {
    supabase.setMode("down");
    expect((await ask("10:00", { headers: { "x-call-key": "x" } })).status).toBe(503);
  });
});

describe("the test from Me", () => {
  it("reaches only the device it was asked for", async () => {
    await register(ANNA, phone);
    await register(ANNA, mac);
    const answer = await test("anna@example.com", phone.endpoint);
    expect(await answer.json()).toEqual({ sent: 1 });
    expect(answer.headers.get("access-control-allow-origin")).toBe("*");
    expect(sent.map((s) => [s.endpoint, s.message.title])).toEqual([[phone.endpoint, "Reminders are on"]]);
    expect(await timer("10:00")).toEqual({ sent: 2 }); // it does not use up a reminder
  });
  it("cannot reach someone else's device", async () => {
    await register(ANNA, phone);
    await register(BEN, mac);
    expect((await test("ben@example.com", phone.endpoint)).status).toBe(410);
    expect(sent).toEqual([]);
  });
  it.each([
    ["no token", {}],
    ["a bad token", { authorization: "Bearer nonsense" }],
  ])("needs a sign-in: %s", async (_, headers) => {
    await register(ANNA, phone);
    expect((await ask("12:00", { headers, body: JSON.stringify({ endpoint: phone.endpoint }) })).status).toBe(401);
    expect(sent).toEqual([]);
  });
  it.each(["", "[", "null", "{}", '{"endpoint":5}'])("refuses a request that makes no sense: %j", async (body) => {
    await register(ANNA, phone);
    expect((await ask("12:00", { headers: { authorization: tokenOf("anna@example.com") }, body })).status).toBe(410);
  });
  it.each([404, 410])("says when the address is no longer any good (%i)", async (status) => {
    await register(ANNA, phone);
    answers[phone.endpoint] = status;
    expect((await test("anna@example.com", phone.endpoint)).status).toBe(410);
    expect(await left()).toEqual([]);
  });
  it("says when it did not arrive", async () => {
    await register(ANNA, phone);
    answers[phone.endpoint] = 503;
    expect(await (await test("anna@example.com", phone.endpoint)).json()).toEqual({ sent: 0 });
  });
});

it("lets the browser ask first, and answers nothing but POST", async () => {
  const headers = { "access-control-request-headers": "authorization,apikey" };
  const answer = await ask("10:00", { method: "OPTIONS", headers });
  expect([answer.status, answer.headers.get("access-control-allow-headers")]).toEqual([204, "authorization, apikey, content-type, x-client-info"]);
  expect((await ask("10:00", { method: "GET" })).status).toBe(405);
});
