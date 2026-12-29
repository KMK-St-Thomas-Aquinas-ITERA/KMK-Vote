import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { extractNim } from "@/lib/voting/identity";

const BASE_PATH = "/sora";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//") || rawNext.includes("\\")) {
    return "/";
  }
  return rawNext.startsWith(`${BASE_PATH}/`) || rawNext === BASE_PATH
    ? rawNext.slice(BASE_PATH.length) || "/"
    : rawNext;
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
  const redirectBase = `${getRedirectBase(request, origin)}${BASE_PATH}`;

  if (oauthError || !code) {
    return NextResponse.redirect(`${redirectBase}/masuk?error=oauth_failed`);
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(`${redirectBase}/masuk?error=oauth_failed`);
  }

  // Verifikasi email tepercaya dari sesi server setelah OAuth callback (PRD 5.2)
  const { data: userData, error: userError } = await supabase.auth.getUser();
  const email = userData.user?.email ?? "";

  if (userError || !userData.user) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${redirectBase}/masuk?error=oauth_failed`);
  }

  if (!extractNim(email)) {
    await supabase.auth.signOut();
    const params = new URLSearchParams({ error: "invalid_email" });
    if (email) params.set("email", email);
    return NextResponse.redirect(`${redirectBase}/masuk?${params.toString()}`);
  }

  return NextResponse.redirect(`${redirectBase}${nextPath}`);
}
