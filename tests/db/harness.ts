import { readdirSync, readFileSync } from "node:fs";
import { PGlite, types } from "@electric-sql/pglite";

const MIGRATIONS = "supabase/migrations";
/** The timer needs extensions that only Supabase has. */
const testable = (file: string) => file.endsWith(".sql") && !file.endsWith("_timer.sql");

/** What Supabase provides around our tables. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create schema vault;
  create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text not null);
  create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(new_secret text, new_name text) returns uuid language sql as
    $$ insert into vault.secrets (secret, name) values (new_secret, new_name) returning id $$;
`;

export const ANNA = "00000000-0000-4000-8000-00000000000a";
export const BEN = "00000000-0000-4000-8000-00000000000b";

/** The role that only the server has. */
export const SERVICE = "service_role";

export interface TestDb {
  /** A person, `SERVICE`, or nobody. */
  as(user: string | null): {
    query<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<R[]>;
  };
  /** As the owner of the database, to arrange what no one else may. */
  exec(sql: string): Promise<unknown>;
  /** Empties every table of ours. */
  clear(): Promise<void>;
  close(): Promise<void>;
}

/** The real migrations on a private in-process Postgres. */
export async function openTestDb(): Promise<TestDb> {
  const asText = (v: string) => v;
  const db = new PGlite({
    parsers: { [types.DATE]: asText, [types.TIMESTAMPTZ]: (v) => new Date(v).toISOString() },
  });
  await db.exec(SUPABASE);
  await db.query("insert into auth.users values ($1), ($2)", [ANNA, BEN]);
  for (const file of readdirSync(MIGRATIONS).filter(testable).sort()) {
    const migration = readFileSync(`${MIGRATIONS}/${file}`, "utf8");
    await db.transaction((tx) => tx.exec(migration));
  }
  return {
    as: (user) => ({
      query: <R>(sql: string, params: unknown[] = []) =>
        db.transaction(async (tx) => {
          await tx.exec(`set local role ${user === SERVICE ? SERVICE : user ? "authenticated" : "anon"}`);
          await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user === SERVICE ? "" : (user ?? "")]);
          return (await tx.query<R>(sql, params)).rows;
        }),
    }),
    exec: (sql) => db.exec(sql),
    clear: async () => {
      const { rows } = await db.query<{ t: string }>(
        "select quote_ident(tablename) t from pg_tables where schemaname = 'public'",
      );
      await db.exec(`truncate ${rows.map((r) => `public.${r.t}`).join(", ")}`);
    },
    close: () => db.close(),
  };
}
