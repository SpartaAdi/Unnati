import { readFileSync } from "node:fs";
import { PGlite, types } from "@electric-sql/pglite";

const MIGRATION = "supabase/migrations/20261223000000_core.sql";

/** What Supabase provides around our tables. */
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

export const ANNA = "00000000-0000-4000-8000-00000000000a";
export const BEN = "00000000-0000-4000-8000-00000000000b";

export interface TestDb {
  as(user: string | null): {
    query<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<R[]>;
  };
  /** Empties every table of ours. */
  clear(): Promise<void>;
  close(): Promise<void>;
}

/** The real migration on a private in-process Postgres. */
export async function openTestDb(): Promise<TestDb> {
  const asText = (v: string) => v;
  const db = new PGlite({
    parsers: { [types.DATE]: asText, [types.TIMESTAMPTZ]: (v) => new Date(v).toISOString() },
  });
  await db.exec(SUPABASE);
  await db.query("insert into auth.users values ($1), ($2)", [ANNA, BEN]);
  const migration = readFileSync(MIGRATION, "utf8");
  await db.transaction((tx) => tx.exec(migration));
  return {
    as: (user) => ({
      query: <R>(sql: string, params: unknown[] = []) =>
        db.transaction(async (tx) => {
          await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
          await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ""]);
          return (await tx.query<R>(sql, params)).rows;
        }),
    }),
    clear: async () => {
      const { rows } = await db.query<{ t: string }>(
        "select quote_ident(tablename) t from pg_tables where schemaname = 'public'",
      );
      await db.exec(`truncate ${rows.map((r) => `public.${r.t}`).join(", ")}`);
    },
    close: () => db.close(),
  };
}
