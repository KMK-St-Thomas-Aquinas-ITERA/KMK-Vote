import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { routes } from "@/lib/routes";

function sanitizeNextPath(rawNext: string | null): string {
  if (
    !rawNext ||
    !rawNext.startsWith("/") ||
    rawNext.startsWith("//") ||
    rawNext.includes("\\")
  ) {
    return routes.dashboard;
  }
  return rawNext;
}

function getRedirectBase(request: Request, origin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  if (!isLocalEnv && forwardedHost) {
    return `https://${forwardedHost}`;
  }
  return origin;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const redirectBase = getRedirectBase(request, origin);

  if (oauthError || !code) {
    return NextResponse.redirect(
      `${redirectBase}${routes.login}?error=oauth_failed`,
    );
  }

  const supabase = await createClient();
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(
      `${redirectBase}${routes.login}?error=oauth_failed`,
    );
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const email = userData.user?.email?.trim().toLowerCase() ?? "";

  if (userError || !userData.user || !email) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${redirectBase}${routes.login}?error=oauth_failed`,
    );
  }

  const { data: staff, error: staffError } = await supabase
    .from("staff_access")
    .select("role, is_active")
    .eq("email_normalized", email)
    .eq("role", "ADMIN")
    .eq("is_active", true)
    .maybeSingle();

  if (staffError || !staff) {
    await supabase.auth.signOut();
    const params = new URLSearchParams({ email });
    return NextResponse.redirect(
      `${redirectBase}${routes.accessDenied}?${params.toString()}`,
    );
  }

  return NextResponse.redirect(`${redirectBase}${nextPath}`);
}
