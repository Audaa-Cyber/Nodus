import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Short-circuit: anonymous visitors have no sb- cookies, skip the Supabase Auth round-trip.
  const hasSupabaseCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  if (!hasSupabaseCookie) return response;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Refresh the cookie-backed session without a remote Auth round-trip on every
  // request. getSession() reads the session from cookies locally and inspects
  // the access token's expiry; it only contacts Supabase Auth when the token is
  // missing or expired and the cookies actually need refreshing. Identity is
  // still verified authoritatively downstream via getVerifiedUser() (getUser).
  try {
    await supabase.auth.getSession();
  } catch {
    // Ignore local session/refresh failures here; protected Server Components,
    // Server Actions, and Route Handlers call getVerifiedUser() and reject
    // unauthenticated requests.
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
