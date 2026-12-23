/**
 * A small stand-in for Supabase: the sign-in and table calls this app makes,
 * over the real migration in a private Postgres. Used by unit and browser tests.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { handleRemind } from "../../src/lib/reminders/remind.ts";
import { ANNA, BEN, openTestDb, SERVICE } from "../db/harness.ts";

/**
 * down: no answer at all. slow: answers after 1.5 seconds. expired: the session is over.
 * lost: the server saves, but the reply never arrives. hang: accepts the request and never answers.
 */
export type Mode = "ok" | "down" | "slow" | "expired" | "lost" | "hang";
export const PASSWORD = "correct horse";
export const USERS: Record<string, string> = { "anna@example.com": ANNA, "ben@example.com": BEN };

/** Shown as `apikey`, it acts as the server's own role, like Supabase's secret key. */
export const SECRET_KEY = "service-test";

const TABLE = /^\/rest\/v1\/([a-z_]+)$/;
const FUNCTION = /^\/rest\/v1\/rpc\/([a-z_]+)$/;
const name = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Object.assign(new Error(`bad name ${s}`), { code: "PGRST100" });
  return s;
};
const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

export async function startFakeSupabase(port = 0) {
  const db = await openTestDb();
  let mode: Mode = "ok";
  let refresh = new Map<string, string>();
  const requests: string[] = [];
  /** Where reminders were sent. Nothing leaves this machine. */
  const pushes: string[] = [];

  function session(sub: string) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const refresh_token = crypto.randomUUID();
    refresh.set(refresh_token, sub);
    const email = Object.keys(USERS).find((e) => USERS[e] === sub);
    return {
      access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub, exp, role: "authenticated" })}.c2ln`,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: exp,
      refresh_token,
      user: {
        id: sub,
        aud: "authenticated",
        role: "authenticated",
        email,
        app_metadata: {},
        user_metadata: {},
      },
    };
  }
  const userOf = (req: IncomingMessage) => {
    try {
      const payload = req.headers.authorization!.split(".")[1];
      return JSON.parse(Buffer.from(payload, "base64url").toString()).sub as string;
    } catch {
      return null;
    }
  };

  async function auth(
    req: IncomingMessage,
    url: URL,
    body: Record<string, string>,
  ): Promise<[number, unknown]> {
    if (url.pathname.endsWith("/logout")) return [204, null];
    if (url.pathname.endsWith("/user")) {
      const sub = userOf(req);
      return sub ? [200, session(sub).user] : [401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" }];
    }
    if (url.pathname.endsWith("/token")) {
      if (url.searchParams.get("grant_type") === "password") {
        const sub = USERS[body.email];
        if (sub && body.password === PASSWORD) {
          if (mode === "expired") mode = "ok"; // a new sign-in starts a new session
          return [200, session(sub)];
        }
        return [400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }];
      }
      const sub = refresh.get(body.refresh_token);
      if (mode === "expired" || !sub) {
        return [400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }];
      }
      return [200, session(sub)];
    }
    return [404, { msg: "not found" }];
  }

  async function rest(req: IncomingMessage, url: URL, body: unknown): Promise<[number, unknown]> {
    if (mode === "expired") return [401, { code: "PGRST303", message: "JWT expired" }];
    const called = FUNCTION.exec(url.pathname);
    if (called) {
      const role = req.headers.apikey === SECRET_KEY ? SERVICE : userOf(req);
      const args = Object.entries(body as Record<string, unknown>);
      const list = args.map(([key], i) => `${name(key)} => $${i + 1}`).join(", ");
      const [{ r }] = await db.as(role).query<{ r: unknown }>(
        `select public.${called[1]}(${list}) as r`,
        args.map(([, value]) => value),
      );
      return r === "" ? [204, null] : [200, r]; // "" is what a function without a result gives here
    }
    const table = `public.${name(TABLE.exec(url.pathname)![1])}`;
    const as = db.as(userOf(req));
    const q = url.searchParams;
    const list = async (sql: string, params: unknown[]) =>
      (await as.query<{ rows: unknown }>(sql, params))[0].rows;

    if (req.method === "POST") {
      const resolution = /resolution=(merge|ignore)-duplicates/.exec(String(req.headers.prefer))?.[1];
      if (q.get("on_conflict") !== "id" || !resolution) {
        return [400, { message: "the fake only knows upsert on id" }];
      }
      const columns = q
        .get("columns")!
        .split(",")
        .map((c) => name(c.replaceAll('"', "")));
      const again = resolution === "ignore" ? "nothing" : `update set ${columns.map((c) => `${c} = excluded.${c}`)}`;
      const rows = await list(
        `with saved as (
           insert into ${table} (${columns})
           select ${columns} from json_populate_recordset(null::${table}, $1::json)
           on conflict (id) do ${again}
           returning *)
         select coalesce(json_agg(saved), '[]')::jsonb as rows from saved`,
        [JSON.stringify(body)],
      );
      return [201, rows];
    }
    const where: string[] = [];
    const params: unknown[] = [];
    let order = "";
    let limit = "limit 1000"; // Supabase never returns more
    for (const [key, value] of q) {
      if (key === "select") continue;
      else if (key === "limit") limit = `limit ${Math.min(1000, Number(value))}`;
      else if (key === "order") {
        order = `order by ${value.split(",").map((o) => name(o.replace(/\.asc$/, "")))}`;
      } else {
        const [, op, arg] = /^(gte|in|eq)\.([\s\S]*)$/.exec(value)!;
        params.push(op === "in" ? arg.slice(1, -1).split(",") : arg);
        where.push(
          op === "in"
            ? `${name(key)} = any($${params.length}::uuid[])`
            : `${name(key)} ${op === "eq" ? "=" : ">="} $${params.length}`,
        );
      }
    }
    if (req.method === "PATCH") {
      const columns = Object.keys(body as object).map(name);
      params.push(JSON.stringify(body));
      const saved = await list(
        `with saved as (
           update ${table} t set ${columns.map((c) => `${c} = new.${c}`)}
           from json_populate_record(null::${table}, $${params.length}::json) new
           where ${where.map((w) => `t.${w}`).join(" and ")}
           returning t.*)
         select coalesce(json_agg(saved), '[]')::jsonb as rows from saved`,
        params,
      );
      return [200, saved];
    }
    const rows = await list(
      `select coalesce(json_agg(r), '[]')::jsonb as rows from
         (select * from ${table} ${where.length ? `where ${where.join(" and ")}` : ""} ${order} ${limit}) r`,
      params,
    );
    return [200, rows];
  }

  const here = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const server = createServer(async (req, res: ServerResponse) => {
    const url = new URL(req.url!, "http://fake");
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const text = Buffer.concat(chunks).toString();
    const body = text ? JSON.parse(text) : {};
    const reply = (status: number, value: unknown) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
        "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
      });
      res.end(status === 204 ? undefined : JSON.stringify(value));
    };
    if (url.pathname === "/__test/reset") {
      mode = "ok";
      refresh = new Map();
      requests.length = 0;
      pushes.length = 0;
      await db.clear();
      return reply(200, {});
    }
    if (url.pathname === "/__test/mode") {
      mode = body.mode;
      return reply(200, {});
    }
    if (mode === "down") return void req.socket.destroy();
    const remind = url.pathname === "/functions/v1/remind";
    if (req.method === "OPTIONS" && !remind) return reply(204, null);
    requests.push(`${req.method} ${url.pathname}`);
    if (mode === "hang") return;
    if (mode === "slow") await new Promise((done) => setTimeout(done, 1500));
    if (remind) {
      const { authorization = "", "x-call-key": shown = "" } = req.headers;
      const answer = await handleRemind(
        new Request(url, {
          method: req.method,
          headers: { authorization, "x-call-key": String(shown) },
          body: req.method === "POST" ? text : undefined,
        }),
        {
          url: here(),
          key: SECRET_KEY,
          now: () => new Date(),
          send: async (to) => {
            pushes.push(String(to));
            return new Response(null, { status: 201 });
          },
        },
      );
      // Its own headers, so the browser tests its real rules about who may ask.
      for (const key of res.getHeaderNames()) res.removeHeader(key);
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      return void res.end(await answer.text());
    }
    try {
      const [status, value] = await (url.pathname.startsWith("/auth/")
        ? auth(req, url, body)
        : rest(req, url, body));
      if (mode === "lost" && req.method !== "GET") return void req.socket.destroy();
      reply(status, value);
    } catch (e) {
      const { code, message } = e as { code?: string; message: string };
      reply(code === "42501" ? 403 : 400, { code: code ?? "XX000", message });
    }
  });
  await new Promise<void>((ready) => server.listen(port, "127.0.0.1", ready));
  return {
    url: here(),
    db,
    requests,
    pushes,
    /** A session as the browser stores it. */
    session: (email: string) => session(USERS[email]),
    setMode: (next: Mode) => void (mode = next),
    close: async () => {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      await db.close();
    },
  };
}
