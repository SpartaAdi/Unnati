import { type Env, handleRemind } from "../../../src/lib/reminders/remind.ts";

/** Supabase runs this file in Deno. Everything it does is in src/lib/reminders. */
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

/** Supabase gives these to every function by itself. The second is the older name of the same thing. */
function secretKey(): string {
  const named = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  return named.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const env: Env = {
  url: Deno.env.get("SUPABASE_URL") ?? "",
  key: secretKey(),
  now: () => new Date(),
  send: (...args) => fetch(...args),
};

Deno.serve((request) => handleRemind(request, env));
