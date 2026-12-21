import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseConfig } from "./config";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
}

export async function updateSession(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.next({ request });
  }

  const pathname = request.nextUrl.pathname;
  const isAuthRoute = pathname.startsWith("/login");
  const isApiRoute = pathname.startsWith("/api/");
  const isPublicAsset =
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname.startsWith("/icons/");

  // Static instant-paint route: never block notification taps on auth.getUser().
  // /pulse hydrates session quietly in the background and saves optimistically.
  if (pathname === "/pulse") {
    return NextResponse.next({ request });
  }

  if (isApiRoute || isPublicAsset) {
    return NextResponse.next({ request });
  }

  // Fast path: skip blocking auth.getUser() network round-trips on Next.js RSC
  // soft navigations and link prefetches when a session cookie already exists.
  const isRscOrPrefetch =
    request.headers.get("rsc") === "1" ||
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";

  if (isRscOrPrefetch && hasSupabaseAuthCookie(request) && !isAuthRoute) {
    return NextResponse.next({ request });
  }

  const isHttps = request.nextUrl.protocol === "https:";
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(config.url, config.anonKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      secure: isHttps,
      maxAge: ONE_YEAR_SECONDS,
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            path: "/",
            sameSite: "lax",
            secure: isHttps,
            maxAge: options?.maxAge === 0 ? 0 : ONE_YEAR_SECONDS,
          }),
        );
      },
    },
  });

  // Full document loads verify & refresh the persistent cookie session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return supabaseResponse;
}
