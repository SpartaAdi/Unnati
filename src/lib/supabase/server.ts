import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabaseConfig } from "./config";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function createClient() {
  const config = getSupabaseConfig();
  if (!config) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(config.url, config.anonKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      maxAge: ONE_YEAR_SECONDS,
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              path: "/",
              sameSite: "lax",
              maxAge: options?.maxAge === 0 ? 0 : ONE_YEAR_SECONDS,
            }),
          );
        } catch {
          // Called from a Server Component — session refresh runs in proxy.ts.
        }
      },
    },
  });
}
