"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { extractNim } from "@/lib/voting/identity";
import { Spinner } from "@/components/ui";

const BASE_PATH = "/sora";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//") || rawNext.includes("\\")) {
    return "/";
  }
  return rawNext.startsWith(`${BASE_PATH}/`) || rawNext === BASE_PATH
    ? rawNext.slice(BASE_PATH.length) || "/"
    : rawNext;
}

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    async function completeOAuth() {
      const oauthError = searchParams.get("error");
      const code = searchParams.get("code");
      const nextPath = sanitizeNextPath(searchParams.get("next"));

      if (oauthError) {
        router.replace("/akses-ditolak?reason=oauth_failed");
        return;
      }

      const supabase = createClient();

      try {
        // createBrowserClient may auto-exchange the PKCE code on init; check existing session first.
        let {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user && code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            // Re-check once in case auto-detection completed concurrently.
            const retry = await supabase.auth.getUser();
            user = retry.data.user;
          } else {
            const res = await supabase.auth.getUser();
            user = res.data.user;
          }
        }

        if (!user) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => { });
          router.replace("/akses-ditolak?reason=oauth_failed");
          return;
        }

        const email = user.email ?? "";
        if (!extractNim(email)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => { });
          const params = new URLSearchParams({ reason: "invalid_email" });
          if (email) params.set("email", email);
          router.replace(`/akses-ditolak?${params.toString()}`);
          return;
        }

        router.replace(nextPath);
      } catch {
        await supabase.auth.signOut({ scope: "local" }).catch(() => { });
        router.replace("/akses-ditolak?reason=oauth_failed");
      }
    }

    void completeOAuth();
  }, [router, searchParams]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas">
      <Spinner label="Memverifikasi akun Google ITERA…" />
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas">
          <Spinner label="Memverifikasi akun Google ITERA…" />
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
