import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routes } from "@/lib/routes";
import { updateSession } from "@/utils/supabase/middleware";

const PROTECTED_PREFIXES = [
  routes.dashboard,
  routes.periode.list,
  routes.validator.list,
  routes.audit,
];

export async function proxy(request: NextRequest) {
  const { supabaseResponse, user, supabase } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (pathname === routes.authCallback || pathname === routes.accessDenied) {
    return supabaseResponse;
  }

  // Jangan kirim HTTP 307 redirect ke HTML /login untuk request Next.js Server Action:
  // fetchServerAction mengharapkan respons RSC, bukan HTML. Autentikasi action tetap
  // dijaga ketat oleh assertActiveAdmin() di sisi server.
  if (request.headers.has("next-action")) {
    return supabaseResponse;
  }

  if (pathname === routes.login) {
    if (user?.email) {
      const normalized = user.email.trim().toLowerCase();
      const { data: staff } = await supabase
        .from("staff_access")
        .select("role, is_active")
        .eq("email_normalized", normalized)
        .eq("role", "ADMIN")
        .eq("is_active", true)
        .maybeSingle();

      if (staff) {
        return NextResponse.redirect(new URL(routes.dashboard, request.url));
      }
    }
    return supabaseResponse;
  }

  const isProtected =
    pathname === routes.home ||
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

  if (!user && isProtected) {
    return NextResponse.redirect(new URL(routes.login, request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
