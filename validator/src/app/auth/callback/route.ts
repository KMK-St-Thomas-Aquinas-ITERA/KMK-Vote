import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  if (searchParams.has("error") || !code) {
    return redirectTo(request, "/?error=oauth_failed");
  }

  const supabase = await createClient();
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return redirectTo(request, "/?error=oauth_failed");
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const email = userData.user?.email?.trim().toLowerCase();

  if (userError || !userData.user || !email) {
    await supabase.auth.signOut();
    return redirectTo(request, "/?error=oauth_failed");
  }

  const { data: access, error: accessError } = await supabase
    .from("staff_access")
    .select("role, is_active")
    .eq("email_normalized", email)
    .maybeSingle();

  if (accessError) {
    await supabase.auth.signOut();
    return redirectTo(request, "/?error=access_check_failed");
  }

  if (
    !access?.is_active ||
    (access.role !== "VALIDATOR" && access.role !== "ADMIN")
  ) {
    await supabase.auth.signOut();
    return redirectTo(request, "/?error=not_authorized");
  }

  return redirectTo(request, "/dashboard");
}
