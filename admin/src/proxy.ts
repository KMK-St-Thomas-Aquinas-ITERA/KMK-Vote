import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routes } from "@/lib/routes";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  const session = request.cookies.get("sora_mock_session")?.value;
  const { pathname } = request.nextUrl;

  if (pathname === routes.login) {
    if (session) {
      return NextResponse.redirect(new URL(routes.dashboard, request.url));
    }
    return response;
  }

  const protectedRoutes = [
    routes.dashboard,
    routes.periode.list,
    routes.validator.list,
    routes.audit,
  ];
  const isProtectedRoute = protectedRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!session && isProtectedRoute) {
    return NextResponse.redirect(new URL(routes.login, request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
