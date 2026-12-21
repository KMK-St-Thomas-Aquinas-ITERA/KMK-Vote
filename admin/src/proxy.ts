import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routes } from "@/lib/routes";

export function proxy(request: NextRequest) {
  const session = request.cookies.get("sora_mock_session")?.value;
  const { pathname } = request.nextUrl;

  if (pathname === routes.login) {
    if (session) {
      return NextResponse.redirect(new URL(routes.dashboard, request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    return NextResponse.redirect(new URL(routes.login, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/dashboard/:path*",
    "/periode/:path*",
    "/validator/:path*",
    "/audit/:path*",
  ],
};
