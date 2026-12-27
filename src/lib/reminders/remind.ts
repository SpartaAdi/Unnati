import { buildPushPayload } from "@block65/webcrypto-web-push";
import { DEFAULT_TIME_ZONE, isTimeZone, type LocalDate } from "../day.ts";
import { dueReminder, lastsSeconds } from "./due.ts";
import { practiceOn, type PushMessage, reminderMessage, testMessage } from "./message.ts";
import { sinceQuestion, slotTimes } from "./slots.ts";

/**
 * Sends the reminders. It runs as a Supabase function, called every 5 minutes by the database's timer,
 * and by Me for a test. It reaches the database only through named functions, and none of them returns his words.
 */
export interface Env {
  /** The Supabase project. */
  url: string;
  /** Its secret key. */
  key: string;
  now(): Date;
  /** Reaches the push services, such as Apple's and Google's. */
  send: typeof fetch;
}

interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}
interface Person {
  user_id: string;
  time_zone: string | null;
  slot_times: string[] | null;
  repeat_minutes: number | null;
  repeat_count: number | null;
  last_wrote: string | null;
  closed: LocalDate[];
  /** Of the latest days. A key from the fixed list, never his words. */
  practices?: { date: LocalDate; practice: string; done: boolean }[];
  devices: Device[];
}
interface Pair {
  publicKey: string;
  privateKey: string;
}
type Outcome = "sent" | "gone" | "failed";

/** Whom Apple and Google can look up if something is wrong. A web address, so that his email stays private. */
const CONTACT = "https://unnati-rouge.vercel.app";
/** A test is for now, not for later. */
const TEST_LASTS_SECONDS = 5 * 60;
const PATIENCE_MS = 10_000;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST",
};
const reply = (status: number, body: object) => Response.json(body, { status, headers: CORS });

export async function handleRemind(request: Request, env: Env): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return reply(405, { error: "POST only" });
  try {
    const shown = request.headers.get("x-call-key");
    const token = request.headers.get("authorization");
    if (shown) return await runTimer(shown, env);
    if (token) return await runTest(token, await endpointIn(request), env);
    return reply(401, { error: "Not allowed" });
  } catch (error) {
    console.error("reminders stopped:", error instanceof Problem ? error.message : "unexpected");
    return reply(503, { error: "Not available" });
  }
}

async function runTimer(shown: string, env: Env): Promise<Response> {
  const { call } = await keys(env);
  if (!call || !same(shown, call)) return reply(401, { error: "Not allowed" });
  const [pair, people] = await Promise.all([signingPair(env), rpc<Person[]>(env, "reminder_facts")]);
  const counts = await Promise.all(people.map((person) => remind(person, pair, env)));
  return reply(200, { sent: counts.reduce((all, n) => all + n, 0) });
}

/** One message to one device of the person who asks. */
async function runTest(token: string, endpoint: string | null, env: Env): Promise<Response> {
  const who = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, authorization: token } });
  if (!who.ok) return reply(401, { error: "Not allowed" });
  const { id } = (await who.json()) as { id: string };
  const people = await rpc<Person[]>(env, "reminder_facts");
  const device = people.find((p) => p.user_id === id)?.devices.find((d) => d.endpoint === endpoint);
  const outcome = device ? await deliver(device, testMessage, TEST_LASTS_SECONDS, await signingPair(env), env) : "gone";
  // The app then asks the phone for a new address.
  if (outcome === "gone") return reply(410, { error: "Unknown device" });
  return reply(200, { sent: outcome === "sent" ? 1 : 0 });
}

async function endpointIn(request: Request): Promise<string | null> {
  const body: unknown = await request.json().catch(() => null);
  const endpoint = body && typeof body === "object" && "endpoint" in body ? body.endpoint : null;
  return typeof endpoint === "string" ? endpoint : null;
}

/** Sends what is due for one person. Returns how many devices got it. */
async function remind(person: Person, pair: Pair, env: Env): Promise<number> {
  const times = slotTimes(person.slot_times);
  const now = env.now();
  const timeZone = person.time_zone && isTimeZone(person.time_zone) ? person.time_zone : DEFAULT_TIME_ZONE;
  const lastWrote = person.last_wrote ? new Date(person.last_wrote) : null;
  const due = dueReminder({
    now,
    timeZone,
    times,
    repeat: person.repeat_minutes ? { minutes: person.repeat_minutes, count: person.repeat_count ?? 1 } : null,
    lastWrote,
    closed: person.closed,
  });
  if (!due) return 0;
  const claim = { user_id: person.user_id, local_date: due.date, slot: due.slot, attempt: due.attempt };
  // The database lets only one caller through, so overlapping runs can't both send.
  if (!(await rpc<boolean>(env, "claim_reminder", claim))) return 0;
  const message = reminderMessage(due.slot, practiceOn(due.date, person.practices), sinceQuestion(lastWrote, now, timeZone));
  const lasts = lastsSeconds({ now, timeZone, times, slot: due.slot });
  const outcomes = await Promise.all(person.devices.map((device) => deliver(device, message, lasts, pair, env)));
  const sent = outcomes.filter((o) => o === "sent").length;
  if (!sent && outcomes.includes("failed")) await rpc(env, "release_reminder", claim); // the next run tries again
  return sent;
}

async function deliver(device: Device, message: PushMessage, ttl: number, pair: Pair, env: Env): Promise<Outcome> {
  try {
    const { method, headers, body } = await buildPushPayload(
      { data: JSON.stringify(message), options: { ttl, topic: "unnati", urgency: "high" } },
      { endpoint: device.endpoint, expirationTime: null, keys: { p256dh: device.p256dh, auth: device.auth } },
      { subject: CONTACT, ...pair },
    );
    const answer = await env.send(device.endpoint, { method, headers, body, signal: AbortSignal.timeout(PATIENCE_MS) });
    if (answer.ok) return "sent";
    console.error("push refused:", answer.status);
    if (answer.status !== 404 && answer.status !== 410) return "failed";
    await rpc(env, "forget_device", { endpoint: device.endpoint });
    return "gone";
  } catch {
    // The error itself can hold the device's address, so it is not logged.
    console.error("push did not arrive");
    return "failed";
  }
}

/** Something this file may put in the logs. */
class Problem extends Error {}

async function rpc<T = void>(env: Env, name: string, args: object = {}): Promise<T> {
  const answer = await fetch(`${env.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: env.key,
      "content-type": "application/json",
      // The older kind of secret key counts only when it is also shown here.
      ...(env.key.startsWith("sb_") ? {} : { authorization: `Bearer ${env.key}` }),
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(PATIENCE_MS),
  }).catch(() => {
    throw new Problem(`${name} did not answer`);
  });
  if (!answer.ok) throw new Problem(`${name} answered ${answer.status}`);
  return (answer.status === 204 ? undefined : await answer.json()) as T;
}

type Keys = { call: string | null; public: string | null; private: string | null };
const keys = (env: Env, made: { new_public: string | null; new_private: string | null } = { new_public: null, new_private: null }) =>
  rpc<Keys>(env, "reminder_keys", made);

/** The pair that signs every message. Made on first use. If two runs make one, the database keeps the first. */
async function signingPair(env: Env): Promise<Pair> {
  let saved = await keys(env);
  if (!saved.public || !saved.private) saved = await keys(env, await makePair());
  if (!saved.public || !saved.private) throw new Problem("no signing keys");
  return { publicKey: saved.public, privateKey: saved.private };
}

async function makePair() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const text = btoa(String.fromCharCode(...raw)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return { new_public: text, new_private: d! };
}

/** Compares without stopping at the first difference, so timing tells nothing. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}
